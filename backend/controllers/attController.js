import { Router } from 'express';
import mysql from 'mysql2/promise';

export default () => {
    let router = Router();

    // Endpoint pour ajouter des attributs
    router.post('/addAtt', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('ADD ATTRIBUTE ') || !query.includes(' TO ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' TO ');
            const attributeDetails = parts[0].replace('ADD ATTRIBUTE ', '').trim(); // Détails de l'attribut
            const tableName = parts[1].trim(); // Nom de la table

            // Validation des noms d'attribut et de table
            const [attributeName, attributeType] = attributeDetails.split(' ');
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
            const actualTableName = existingTable[0].table_name; // Récupérer le nom de la table en fonction de l'id

            // Vérification si l'attribut existe déjà dans la table
            const [existingAttribute] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND table_id = ?",
                [attributeName, tableId]
            );
            if (existingAttribute.length > 0) {
                throw new Error(`L'attribut '${attributeName}' existe déjà dans la table '${tableName}'.`);
            }

            // Vérification si une clé primaire existe déjà dans la table
            const [primaryKey] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE table_id = ? AND is_primary_key = 1",
                [tableId]
            );

            let isPrimaryKey = 0; // Valeur par défaut si ce n'est pas une clé primaire
            if (attributeType.toUpperCase() === 'PRIMARY') {
                if (primaryKey.length > 0) {
                    throw new Error(`Une clé primaire existe déjà dans la table '${tableName}'. L'insertion de l'attribut '${attributeName}' est annulée.`);
                }
                isPrimaryKey = 1;
            }

            // Ajouter l'attribut dans 'General_Attribute_Tables' avec la condition de la clé primaire et le table_name automatique
            await connection.execute(
                "INSERT INTO General_Attribute_Tables (attribute_name, data_type, table_id, is_primary_key, table_name) VALUES (?, ?, ?, ?, ?)",
                [attributeName, attributeType, tableId, isPrimaryKey, actualTableName]
            );

            resultMessage = `L'attribut '${attributeName}' a été ajouté à la table '${actualTableName}' dans la base de données '${dbName}'.`;
            queryMessage = `INSERT INTO General_Attribute_Tables (attribute_name, data_type, table_id, is_primary_key, table_name) VALUES ('${attributeName}', '${attributeType}', ${tableId}, ${isPrimaryKey}, '${actualTableName}');`;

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

    router.post('/showAtt', async (req, res) => {
        const { query } = req.body;
    
        // Validation de la syntaxe de la requête
        if (!query.trim().toUpperCase().startsWith('SHOW ATTRIBUTES;')) {
            return res.status(400).json({ errorMessage: 'Syntax Error: Requête invalide' });
        }
    
        try {
            // Connexion à la base de données "metadonnees"
            const connection = await mysql.createConnection({
                host: 'localhost',
                user: 'root',
                password: '',
                database: 'metadonnees',
            });
    
            // Requête pour récupérer le nom des tables et les attributs associés
            const [tablesWithAttributes] = await connection.execute(`
                SELECT table_name, attribute_name
                FROM  General_Attribute_Tables
                ORDER BY table_name;
            `);
    
            await connection.end();
    
            // Retourner les résultats sous forme de réponse
            res.status(200).json({
                tablesWithAttributes,
                queryMessage: `SELECT * FROM General_Attribute_Tables ORDER BY table_name;`,
            });
        } catch (error) {
            console.error('Erreur lors de l\'exécution de la requête:', error);
            res.status(500).json({
                errorMessage: 'Erreur lors de l\'exécution de la requête',
                error: error.message,
            });
        }
    });

    // Endpoint pour renommer un attribut
    router.post('/renameAtt', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';
    
        try {
            if (!query.startsWith('RENAME ATTRIBUTE ') || !query.includes(' TO ')) {
                throw new Error('Syntax Error: Requête invalide');
            }
    
            const parts = query.replace(/;$/, '').trim().split(' TO ');
            const oldAttributeName = parts[0].replace('RENAME ATTRIBUTE ', '').trim();
            const newAttributeName = parts[1].trim();
    
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });
    
            const [existingAttribute] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ?",
                [oldAttributeName]
            );
    
            if (existingAttribute.length === 0) {
                throw new Error(`L'attribut '${oldAttributeName}' n'existe pas.`);
            }
    
            await connection.execute(
                "UPDATE General_Attribute_Tables SET attribute_name = ? WHERE attribute_name = ?",
                [newAttributeName, oldAttributeName]
            );
    
            await connection.execute(
                "UPDATE general_value_table SET attributeName = ? WHERE attributeName = ?",
                [newAttributeName, oldAttributeName]
            );
    
            resultMessage = `L'attribut '${oldAttributeName}' a été renommé en '${newAttributeName}'.`;
            queryMessage = `UPDATE General_Attribute_Tables SET attribute_name = '${newAttributeName}' WHERE attribute_name = '${oldAttributeName}';`;
    
            await connection.end();
    
        } catch (error) {
            errorMessage = `Erreur : ${error.message}`;
            console.error(error);
        }
    
        res.status(200).json({
            resultMessage,
            errorMessage,
            queryMessage
        });
    });    

    return router;
};