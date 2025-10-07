import { Router } from 'express';
import mysql from 'mysql2/promise';

export default () => {
    let router = Router();

    // Endpoint CREATE PRIMARY KEY
    router.post('/createPK', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('CREATE PRIMARY KEY ') || !query.includes(' AS ') || !query.includes(' TO ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' TO ');
            const attributeDetails = parts[0].replace('CREATE PRIMARY KEY ', '').trim(); // Détails de l'attribut
            const tableName = parts[1].trim(); // Nom de la table

            // Validation des noms d'attribut et de table
            const [attributeName, attributeType] = attributeDetails.split(' AS ');
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(attributeName) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(tableName)) {
                throw new Error('Syntax Error: Nom de l\'attribut ou de la table invalide');
            }

            // Connexion à la base de données "metadonnees"
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });

            // Vérification si une base de données est active
            const [activeDb] = await connection.execute("SELECT id, db_name FROM General_BD_Tables WHERE is_used = 1");
            if (activeDb.length === 0) {
                throw new Error('Aucune base de données active. Veuillez sélectionner une base de données mère.');
            }
            const dbId = activeDb[0].id;
            const dbName = activeDb[0].db_name;

            // Vérification si la table existe dans la base de données active
            const [existingTable] = await connection.execute(
                "SELECT * FROM General_Table_Tables WHERE table_name = ? AND db_id = ?",
                [tableName, dbId]
            );
            if (existingTable.length === 0) {
                throw new Error(`La table '${tableName}' n'existe pas dans la base de données active '${dbName}'.`);
            }
            const tableId = existingTable[0].id;

            // Vérification si une clé primaire existe déjà dans la table
            const [primaryKey] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE table_id = ? AND is_primary_key = 1",
                [tableId]
            );

            // Si une clé primaire existe déjà, annuler l'insertion
            if (primaryKey.length > 0) {
                throw new Error(`Une clé primaire existe déjà dans la table '${tableName}'. L'insertion de l'attribut '${attributeName}' est annulée.`);
            }

            // Ajouter l'attribut dans 'General_Attribute_Tables' avec la condition de la clé primaire
            await connection.execute(
                "INSERT INTO General_Attribute_Tables (attribute_name, data_type, table_id, is_primary_key) VALUES (?, ?, ?, 1)",
                [attributeName, attributeType, tableId]
            );

            // Ajouter l'attribut dans la table 'General_Primary_Tables'
            await connection.execute(
                "INSERT INTO General_Primary_Tables (table_name, column_name, is_primary_key, timestamp_insert) VALUES (?, ?, 1, NOW())",
                [tableName, attributeName]
            );

            resultMessage = `L'attribut '${attributeName}' a été ajouté en tant que clé primaire à la table '${tableName}' dans la base de données '${dbName}'.`;
            queryMessage = `INSERT INTO General_Attribute_Tables (attribute_name, data_type, table_id, is_primary_key) VALUES ('${attributeName}', '${attributeType}', ${tableId}, 1);
                            INSERT INTO General_Primary_Tables (table_name, column_name, is_primary_key, timestamp_insert) VALUES ('${tableName}', '${attributeName}', 1, NOW());`;

            // Fermer la connexion
            await connection.end();

        } catch (error) {
            errorMessage = error.message;
        }

        // Renvoyer la réponse au frontend
        res.status(200).json({
            resultMessage,
            errorMessage,
            queryMessage
        });
    });

    // Endpoint ADD PRIMARY KEY
    router.post('/addPK', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('ADD PRIMARY KEY ') || !query.includes(' TO ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' TO ');
            const attributeDetails = parts[0].replace('ADD PRIMARY KEY ', '').trim(); // Détails de l'attribut
            const tableName = parts[1].trim(); // Nom de la table

            // Validation des noms d'attribut et de table
            const [attributeName] = attributeDetails.split(' ');
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(attributeName) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(tableName)) {
                throw new Error('Syntax Error: Nom de l\'attribut ou de la table invalide');
            }

            // Connexion à la base de données "metadonnees"
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });

            // Vérification si une base de données est active
            const [activeDb] = await connection.execute("SELECT id, db_name FROM General_BD_Tables WHERE is_used = 1");
            if (activeDb.length === 0) {
                throw new Error('Aucune base de données active. Veuillez sélectionner une base de données mère.');
            }
            const dbId = activeDb[0].id;
            const dbName = activeDb[0].db_name;

            // Vérification si la table existe dans la base de données active
            const [existingTable] = await connection.execute(
                "SELECT * FROM General_Table_Tables WHERE table_name = ? AND db_id = ?",
                [tableName, dbId]
            );
            if (existingTable.length === 0) {
                throw new Error(`La table '${tableName}' n'existe pas dans la base de données active '${dbName}'.`);
            }
            const tableId = existingTable[0].id;

            // Vérification si l'attribut existe dans la table
            const [existingAttribute] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND table_id = ?",
                [attributeName, tableId]
            );
            if (existingAttribute.length === 0) {
                throw new Error(`L'attribut '${attributeName}' n'existe pas dans la table '${tableName}'.`);
            }

            // Vérification si une clé primaire existe déjà dans la table
            const [primaryKey] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE table_id = ? AND is_primary_key = 1",
                [tableId]
            );

            if (primaryKey.length > 0) {
                throw new Error(`Une clé primaire existe déjà dans la table '${tableName}'. L'attribut '${attributeName}' ne peut pas être défini comme clé primaire.`);
            }

            // Mise à jour de l'attribut pour le définir comme clé primaire
            await connection.execute(
                "UPDATE General_Attribute_Tables SET is_primary_key = 1 WHERE attribute_name = ? AND table_id = ?",
                [attributeName, tableId]
            );

            // Ajouter l'attribut dans la table 'General_Primary_Tables'
            await connection.execute(
                "INSERT INTO General_Primary_Tables (table_name, column_name, is_primary_key, timestamp_insert) VALUES (?, ?, 1, NOW())",
                [tableName, attributeName]
            );

            resultMessage = `L'attribut '${attributeName}' a été défini comme clé primaire dans la table '${tableName}' de la base de données '${dbName}'.`;
            queryMessage = `UPDATE General_Attribute_Tables SET is_primary_key = 1 WHERE attribute_name = '${attributeName}' AND table_id = ${tableId};
                            INSERT INTO General_Primary_Tables (table_name, column_name, is_primary_key, timestamp_insert) VALUES ('${tableName}', '${attributeName}', 1, NOW());`;

            // Fermer la connexion
            await connection.end();

        } catch (error) {
            errorMessage = error.message;
        }

        // Renvoyer la réponse au frontend
        res.status(200).json({
            resultMessage,
            errorMessage,
            queryMessage
        });
    });

    // Endpoint REMOVE PRIMARY KEY
    router.post('/removePK', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('REMOVE PRIMARY KEY ') || !query.includes(' FROM ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' FROM ');
            const attributeDetails = parts[0].replace('REMOVE PRIMARY KEY ', '').trim(); // Détails de l'attribut
            const tableName = parts[1].trim(); // Nom de la table

            // Validation des noms d'attribut et de table
            const [attributeName] = attributeDetails.split(' ');
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(attributeName) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(tableName)) {
                throw new Error('Syntax Error: Nom de l\'attribut ou de la table invalide');
            }

            // Connexion à la base de données "metadonnees"
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });

            // Vérification si une base de données est active
            const [activeDb] = await connection.execute("SELECT id, db_name FROM General_BD_Tables WHERE is_used = 1");
            if (activeDb.length === 0) {
                throw new Error('Aucune base de données active. Veuillez sélectionner une base de données mère.');
            }
            const dbId = activeDb[0].id;
            const dbName = activeDb[0].db_name;

            // Vérification si la table existe dans la base de données active
            const [existingTable] = await connection.execute(
                "SELECT * FROM General_Table_Tables WHERE table_name = ? AND db_id = ?",
                [tableName, dbId]
            );
            if (existingTable.length === 0) {
                throw new Error(`La table '${tableName}' n'existe pas dans la base de données active '${dbName}'.`);
            }
            const tableId = existingTable[0].id;

            // Vérification si l'attribut existe dans la table
            const [existingAttribute] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND table_id = ?",
                [attributeName, tableId]
            );
            if (existingAttribute.length === 0) {
                throw new Error(`L'attribut '${attributeName}' n'existe pas dans la table '${tableName}'.`);
            }

            // Vérification si l'attribut est une clé primaire
            const [primaryKey] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND table_id = ? AND is_primary_key = 1",
                [attributeName, tableId]
            );

            if (primaryKey.length === 0) {
                throw new Error(`L'attribut '${attributeName}' n'est pas une clé primaire dans la table '${tableName}'.`);
            }

            // Mise à jour de l'attribut pour le définir comme non-clé primaire
            await connection.execute(
                "UPDATE General_Attribute_Tables SET is_primary_key = 0 WHERE attribute_name = ? AND table_id = ?",
                [attributeName, tableId]
            );

            resultMessage = `La clé primaire de l'attribut '${attributeName}' a été supprimée dans la table '${tableName}' de la base de données '${dbName}'.`;
            queryMessage = `UPDATE General_Attribute_Tables SET is_primary_key = 0 WHERE attribute_name = '${attributeName}' AND table_id = ${tableId};`;

            // Fermer la connexion
            await connection.end();

        } catch (error) {
            errorMessage = error.message;
        }

        // Renvoyer la réponse au frontend
        res.status(200).json({
            resultMessage,
            errorMessage,
            queryMessage
        });
    });

    // Endpoint pour SHOW PRIMARY KEY
    // Endpoint pour SHOW PRIMARY KEY
    router.post('/showPK', async (req, res) => {
        const { query } = req.body;

        // Validation de la requête en permettant les deux formes (avec ou sans point-virgule)
        const normalizedQuery = query.trim().toUpperCase();
        if (normalizedQuery !== 'SHOW PRIMARY KEY' && normalizedQuery !== 'SHOW PRIMARY KEY;') {
            return res.status(400).json({ errorMessage: 'Syntax Error: Requête invalide' });
        }

        try {
            const connection = await mysql.createConnection({
                host: 'localhost',
                user: 'root',
                password: '',
                database: 'metadonnees'
            });

            // Utilisation de la jointure pour récupérer le nom de l'attribut
            const [primaryKeyRecords] = await connection.execute(`
                SELECT * FROM General_Primary_Tables WHERE is_primary_key = 1 ORDER BY timestamp_insert
            `);             

            console.log('Primary Key Records:', primaryKeyRecords);  // Vérifiez la structure des données retournées

            await connection.end();

            res.status(200).json({
                primaryKeyRecords,
                queryMessage: `SELECT gpt.table_name, gat.attribute_name FROM General_Primary_Tables gpt JOIN General_Attribute_Tables gat ON gpt.table_name = gat.table_name WHERE gpt.is_primary_key = 1 ORDER BY gpt.timestamp_insert`
            });
        } catch (error) {
            console.error('Erreur:', error);
            res.status(500).json({
                errorMessage: 'Erreur lors de l\'exécution de la requête',
                error: error.message
            });
        }
    });

    // Endpoint SELECT FROM (primary key)
    router.post('/selectPK', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('SELECT ') || !query.includes(' FROM ') || !query.includes(' WHERE ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' FROM ');
            const selectDetails = parts[0].replace('SELECT ', '').trim(); // Colonnes à sélectionner
            const tableWhereDetails = parts[1].trim().split(' WHERE ');
            const tableName = tableWhereDetails[0].trim(); // Nom de la table
            const condition = tableWhereDetails[1].trim(); // Condition WHERE

            // Validation des noms de table et de condition
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(tableName)) {
                throw new Error('Syntax Error: Nom de la table invalide');
            }

            // Connexion à la base de données "metadonnees"
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });

            // Vérification si une base de données est active
            const [activeDb] = await connection.execute("SELECT id, db_name FROM General_BD_Tables WHERE is_used = 1");
            if (activeDb.length === 0) {
                throw new Error('Aucune base de données active. Veuillez sélectionner une base de données mère.');
            }
            const dbId = activeDb[0].id;
            const dbName = activeDb[0].db_name;

            // Vérification si la table existe dans la base de données active
            const [existingTable] = await connection.execute(
                "SELECT * FROM General_Table_Tables WHERE table_name = ? AND db_id = ?",
                [tableName, dbId]
            );
            if (existingTable.length === 0) {
                throw new Error(`La table '${tableName}' n'existe pas dans la base de données active '${dbName}'.`);
            }
            const tableId = existingTable[0].id;

            // Vérification si la condition WHERE fait référence à une clé primaire (nous supposons que la clé primaire est unique)
            const primaryKeyColumn = condition.split('=')[0].trim(); // Nous supposons que la condition est sous la forme "id = value"
            const [primaryKey] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE table_id = ? AND attribute_name = ? AND is_primary_key = 1",
                [tableId, primaryKeyColumn]
            );
            if (primaryKey.length === 0) {
                throw new Error(`Aucune clé primaire trouvée pour la condition WHERE '${primaryKeyColumn}' dans la table '${tableName}'.`);
            }

            // Exécution de la requête SELECT
            const [rows] = await connection.execute(
                `SELECT ${selectDetails} FROM ${tableName} WHERE ${condition}`,
            );

            // Vérification si des résultats ont été trouvés
            if (rows.length === 0) {
                throw new Error(`Aucune donnée trouvée pour la condition '${condition}' dans la table '${tableName}'.`);
            }

            resultMessage = `Les résultats de la requête SELECT pour la table '${tableName}' ont été trouvés.`;
            queryMessage = `SELECT ${selectDetails} FROM ${tableName} WHERE ${condition};`;

            // Fermer la connexion
            await connection.end();

            // Renvoyer la réponse au frontend
            res.status(200).json({
                resultMessage,
                errorMessage,
                queryMessage,
                data: rows
            });

        } catch (error) {
            errorMessage = error.message;
            res.status(400).json({
                resultMessage: '',
                errorMessage,
                queryMessage: ''
            });
        }
    });

    return router;
};