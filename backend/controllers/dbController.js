import { Router } from 'express';
import mysql from 'mysql2/promise';

export default () => {
    let router = Router();

    // Endpoint pour CREATE DATABASES
    router.post('/createDb', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe
            if (!query.startsWith('CREATE DATABASE ') || !query.endsWith(';')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction du nom de la base de données
            let dbName = query.split(' ')[2].replace(/;$/, '');

            // Validation du nom de la base de données
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(dbName)) {
                throw new Error("Syntax Error: Requête invalide");
            }

            // Connexion à la base de données "metadonnees"
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });

            // Vérification si la base existe déjà
            const [existingTables] = await connection.execute(`SHOW TABLES LIKE '${dbName}'`);
            if (existingTables.length > 0) {
                throw new Error(`La base de données '${dbName}' existe déjà.`);
            }

            // Créer une table simulant la base de données
            await connection.execute(`
                CREATE TABLE \`${dbName}\` (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            `);

            // Insérer dans la table de suivi
            await connection.execute(`INSERT INTO General_BD_Tables (db_name, timestamp_insert) VALUES (?, NOW());`, [dbName]);

            // Récupérer les bases de données récemment créées
            const [dbsCreated] = await connection.execute("SELECT db_name FROM General_BD_Tables WHERE db_name = ?", [dbName]);

            // Fermer la connexion
            await connection.end();

            // Message de succès et la requête interne
            resultMessage = `INSERT INTO General_BD_Tables (db_name, timestamp_insert) VALUES ('${dbName}', NOW());`;
            queryMessage = `INSERT INTO General_BD_Tables (db_name, timestamp_insert) VALUES ('${dbName}', NOW());`;  // Requête interne

        } catch (error) {
            errorMessage = error.message;  // Message d'erreur spécifique
        }

        // Renvoyer la réponse au frontend
        res.status(200).json({
            resultMessage,
            errorMessage,
            queryMessage
        });
    });

    // Endpoint pour SHOW DATABASES
    router.post('/showDb', async (req, res) => {
        const { query } = req.body;

        // Validation de la syntaxe
        if (query.trim().toUpperCase() !== 'SHOW DATABASES;') {
            return res.status(400).json({ errorMessage: 'Syntax Error: Requête invalide' });
        }

        try {
            const connection = await mysql.createConnection({
                host: 'localhost',
                user: 'root',
                password: '',
                database: 'metadonnees'
            });

            // Exécuter la requête
            const [generalDbRecords] = await connection.execute(`
                SELECT * FROM General_BD_Tables ORDER BY timestamp_insert;
            `);

            console.log('General DB Records:', generalDbRecords);  // Vérifiez la structure des données retournées

            await connection.end();

            res.status(200).json({
                generalDbRecords,
                queryMessage: `SELECT * FROM General_BD_Tables ORDER BY timestamp_insert DESC;`
            });
        } catch (error) {
            console.error('Erreur:', error);
            res.status(500).json({
                errorMessage: 'Erreur lors de l\'exécution de la requête',
                error: error.message
            });
        }
    });

    // Endpoint pour DELETE DATABASE
    router.post('/deleteDb', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';
    
        try {
            // Vérification de la syntaxe
            if (!query.startsWith('DROP DATABASE ') || !query.endsWith(';')) {
                throw new Error('Syntax Error: Requête invalide');
            }
    
            // Extraction du nom de la base de données
            let dbName = query.split(' ')[2].replace(/;$/, '');
    
            // Validation du nom de la base de données
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(dbName)) {
                throw new Error("Syntax Error: Requête invalide");
            }
    
            // Connexion à la base de données "metadonnees"
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });
    
            // Vérification si la base existe
            const [existingTables] = await connection.execute(`SHOW TABLES LIKE '${dbName}'`);
            if (existingTables.length === 0) {
                throw new Error(`La base de données '${dbName}' n'existe pas.`);
            }
    
            // Suppression de la table simulant la base de données
            await connection.execute(`DROP TABLE \`${dbName}\``);
    
            // Suppression de l'enregistrement dans la table de suivi
            await connection.execute(`DELETE FROM General_BD_Tables WHERE db_name = ?;`, [dbName]);
    
            // Requête interne pour la suppression
            queryMessage = `DROP FROM General_BD_Tables WHERE db_name = '${dbName}';`;
    
            // Message de succès
            resultMessage = `La base de données '${dbName}' a été supprimée avec succès.`;
    
            // Fermer la connexion
            await connection.end();
    
        } catch (error) {
            errorMessage = error.message;  // Message d'erreur spécifique
        }
    
        // Renvoyer la réponse au frontend
        res.status(200).json({
            resultMessage,
            errorMessage,
            queryMessage
        });
    });

    // Endpoint pour RENAME DATABASE
    router.post('/renameDb', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';
    
        try {
            // Vérification de la syntaxe
            if (!query.startsWith('RENAME DATABASE ') || !query.endsWith(';')) {
                throw new Error('Syntax Error: Requête invalide');
            }
    
            // Extraction des noms de bases de données
            const parts = query.split(' ');
            const oldDbName = parts[2];
            const newDbName = parts[4].replace(/;$/, ''); // Suppression du point-virgule à la fin du nom
    
            // Validation des noms de bases de données
            const regex = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
            if (!regex.test(oldDbName) || !regex.test(newDbName)) {
                throw new Error("Syntax Error: Noms de bases de données invalides");
            }
    
            // Connexion à la base de données "metadonnees"
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });
    
            // Vérification si l'ancienne base de données existe
            const [existingOldDb] = await connection.execute(`SHOW TABLES LIKE '${oldDbName}'`);
            if (existingOldDb.length === 0) {
                throw new Error(`La base de données '${oldDbName}' n'existe pas.`);
            }
    
            // Vérification si la nouvelle base existe déjà
            const [existingNewDb] = await connection.execute(`SHOW TABLES LIKE '${newDbName}'`);
            if (existingNewDb.length > 0) {
                throw new Error(`La base de données '${newDbName}' existe déjà.`);
            }
    
            // Étape 1 : Renommer la base de données dans la table General_BD_Tables
            await connection.execute(`UPDATE General_BD_Tables SET db_name = ? WHERE db_name = ?;`, [newDbName, oldDbName]);
    
            // Étape 2 : Renommer la table simulée de l'ancienne base de données
            await connection.execute(`RENAME TABLE \`${oldDbName}\` TO \`${newDbName}\`;`);
    
            // Message de succès
            resultMessage = `La base de données '${oldDbName}' a été renommée en '${newDbName}' avec succès.`;
    
            // Requête interne pour le renommage
            queryMessage = `UPDATE General_BD_Tables SET db_name = '${newDbName}' WHERE db_name = '${oldDbName}';`;
    
            // Fermer la connexion
            await connection.end();
    
        } catch (error) {
            errorMessage = error.message;  // Message d'erreur spécifique
        }
    
        // Renvoyer la réponse au frontend sans afficher le message d'erreur SQL
        res.status(200).json({
            resultMessage,
            errorMessage, // Affiche uniquement les erreurs spécifiques, sans erreur SQL
            queryMessage  // Affiche la requête interne
        });
    });
    
    // Endpoint pour USE DATABASE
    router.post('/useDb',async (req, res) => {
        const { query } = req.body;
    
        try {
            // Vérification de la validité de la requête
            if (!query.startsWith('USE ') || !query.endsWith(';')) {
                throw new Error('Syntax Error: Requête invalide');
            }
    
            // Extraction du nom de la base de données à partir de la requête
            const dbName = query.split(' ')[1].replace(';', '');
            
            // Validation du nom de la base de données (commence par une lettre)
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(dbName)) {
                throw new Error("Syntax Error: Nom de base de données invalide");
            }
    
            // Connexion à la base de données métadonnées
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });
    
            // Vérification de l'existence de la base de données dans la table General_BD_Tables
            const [existingDb] = await connection.execute(
                `SELECT db_name FROM General_BD_Tables WHERE db_name = ?`,
                [dbName]
            );
    
            if (existingDb.length === 0) {
                throw new Error(`La base de données '${dbName}' n'existe pas.`);
            }
    
            // Mettre à jour la base de données active dans la table General_BD_Tables
            await connection.execute(
                `UPDATE General_BD_Tables SET is_used = 0 WHERE is_used = 1`
            );
            await connection.execute(
                `UPDATE General_BD_Tables SET is_used = 1 WHERE db_name = ?`,
                [dbName]
            );
    
            // Réponse de succès
            res.status(200).json({
                resultMessage: `SELECT '${dbName}' FROM General_Bd_Tables.`,
                errorMessage: null
            });
    
        } catch (error) {
            console.error(error);
            res.status(500).json({
                resultMessage: null,
                errorMessage: error.message
            });
        }
    });
    
    return router;
};