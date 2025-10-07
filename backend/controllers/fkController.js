import { Router } from 'express';
import mysql from 'mysql2/promise';

export default () => {
    let router = Router();

    // Endpoint CREATE FOREIGN KEY
    router.post('/createFK', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('CREATE FOREIGN KEY ') || !query.includes(' reference ') || !query.includes(' TO ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' TO ');
            const foreignKeyDetails = parts[0].replace('CREATE FOREIGN KEY ', '').trim(); // Détails de la clé étrangère
            const tableName = parts[1].trim(); // Nom de la table

            // Validation des noms d'attribut et de table
            const [attributeName, referenceTable, referenceColumn] = foreignKeyDetails.split(' reference ');
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(attributeName) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(tableName) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(referenceTable) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(referenceColumn)) {
                throw new Error('Syntax Error: Nom d\'attribut, de table ou de colonne invalide');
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

            // Vérification si la table référencée existe
            const [referencedTable] = await connection.execute(
                "SELECT * FROM General_Table_Tables WHERE table_name = ? AND db_id = ?",
                [referenceTable, dbId]
            );
            if (referencedTable.length === 0) {
                throw new Error(`La table '${referenceTable}' n'existe pas dans la base de données active '${dbName}'.`);
            }
            

            // Vérification si la colonne référencée existe dans la table référencée et est une clé primaire
            const [referencedColumnData] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND table_id = ? AND is_primary_key = 1",
                [referenceColumn, referencedTable[0].id]
            );
            if (referencedColumnData.length === 0) {
                throw new Error(`La colonne '${referenceColumn}' dans la table '${referenceTable}' n'est pas une clé primaire.`);
            }
            // Vérification si la colonne référencée existe dans la table 'General_Primary_Tables'
            const [primaryColumnCheck] = await connection.execute(
                "SELECT * FROM General_Primary_Tables WHERE column_name = ?",
                [referenceColumn]
            );
            if (primaryColumnCheck.length === 0) {
                throw new Error(`La colonne '${referenceColumn}' n'existe pas dans la table 'General_Primary_Tables'.`);
            }

            // Vérification si une clé étrangère existe déjà entre les deux tables
            const [existingForeignKey] = await connection.execute(
                "SELECT * FROM General_Foreign_Tables WHERE table_name = ? AND column_name = ? AND referenced_table_name = ? AND referenced_column_name = ?",
                [tableName, attributeName, referenceTable, referenceColumn]
            );
            if (existingForeignKey.length > 0) {
                throw new Error(`Une clé étrangère existe déjà entre '${tableName}' et '${referenceTable}'.`);
            }
            // Insertion de la clé étrangère dans la table General_Foreign_Tables
            await connection.execute(
                "INSERT INTO General_Foreign_Tables (table_name, column_name, referenced_table_name, referenced_column_name, is_foreign_key) VALUES (?, ?, ?, ?, 1)",
                [tableName, attributeName, referenceTable, referenceColumn]
            );

            // Marquer l'attribut comme clé étrangère dans General_Attribute_Tables
            await connection.execute(
                "UPDATE General_Attribute_Tables SET is_foreign_key = 1 WHERE attribute_name = ? AND table_id = ?",
                [attributeName, tableId]
            );

            resultMessage = `La clé étrangère entre '${attributeName}' de '${tableName}' et '${referenceColumn}' de '${referenceTable}' a été ajoutée avec succès.`;
            queryMessage = `INSERT INTO General_Foreign_Tables (table_name, column_name, referenced_table_name, referenced_column_name, is_foreign_key) VALUES ('${tableName}', '${attributeName}', '${referenceTable}', '${referenceColumn}', 1);`;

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

    // Endpoint pour afficher les clés étrangères dans la table General_Foreign_Tables
    router.post('/showFK', async (req, res) => {
        const { query } = req.body;
        
        // Validation de la syntaxe
        if (query.trim().toUpperCase() !== 'SHOW FOREIGN KEY;') {
            return res.status(400).json({ errorMessage: 'Syntax Error: Requête invalide' });
        }

        try {
            const connection = await mysql.createConnection({
                host: 'localhost',
                user: 'root',
                password: '',
                database: 'metadonnees'
            });

            // Exécuter la requête pour afficher les clés étrangères dans la table General_Foreign_Tables
            const [foreignKeyRecords] = await connection.execute(`
                SELECT * FROM General_Foreign_Tables WHERE is_foreign_key = 1 ORDER BY timestamp_insert;
            `);

            console.log('Foreign Key Records:', foreignKeyRecords);  // Vérifie la structure des données retournées

            await connection.end();

            // Renvoyer la réponse avec les résultats
            res.status(200).json({
                foreignKeyRecords,
                queryMessage: `SELECT * FROM General_Foreign_Tables WHERE is_foreign_key = 1 ORDER BY timestamp_insert;`
            });
        } catch (error) {
            console.error('Erreur:', error);
            res.status(500).json({
                errorMessage: 'Erreur lors de l\'exécution de la requête',
                error: error.message
            });
        }
    });

    // Endpoint pour ajouter une clé étrangère
    router.post('/addFK', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('ADD FOREIGN KEY ') || !query.includes(' TO ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' TO ');
            const foreignKeyDetails = parts[0].replace('ADD FOREIGN KEY ', '').trim(); // Détails de la clé étrangère
            const childTable = parts[1].trim(); // Nom de la table enfant

            // Validation des noms de la clé étrangère et de la table
            const [foreignKeyColumn, referenceTable, referenceColumn] = foreignKeyDetails.split(' ');
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(foreignKeyColumn) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(childTable) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(referenceTable) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(referenceColumn)) {
                throw new Error('Syntax Error: Nom de la clé étrangère, de la table ou de la colonne invalide');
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

            // Vérification si la table enfant existe dans la base de données active
            const [existingChildTable] = await connection.execute(
                "SELECT * FROM General_Table_Tables WHERE table_name = ? AND db_id = ?",
                [childTable, dbId]
            );
            if (existingChildTable.length === 0) {
                throw new Error(`La table '${childTable}' n'existe pas dans la base de données active '${dbName}'.`);
            }
            const childTableId = existingChildTable[0].id;
            const actualChildTableName = existingChildTable[0].table_name;

            // Vérification si la table de référence existe dans la base de données active
            const [existingReferenceTable] = await connection.execute(
                "SELECT * FROM General_Table_Tables WHERE table_name = ? AND db_id = ?",
                [referenceTable, dbId]
            );
            if (existingReferenceTable.length === 0) {
                throw new Error(`La table de référence '${referenceTable}' n'existe pas dans la base de données active '${dbName}'.`);
            }
            const referenceTableId = existingReferenceTable[0].id;

            // Vérification si la colonne de référence est une clé primaire dans la table de référence
            const [primaryKeyCheck] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE table_id = ? AND attribute_name = ? AND is_primary_key = 1",
                [referenceTableId, referenceColumn]
            );
            if (primaryKeyCheck.length === 0) {
                throw new Error(`La colonne '${referenceColumn}' dans la table '${referenceTable}' n'est pas une clé primaire.`);
            }

            // Vérification si la colonne référencée existe dans la table 'General_Primary_Tables'
            const [primaryColumnCheck] = await connection.execute(
                "SELECT * FROM General_Primary_Tables WHERE column_name = ?",
                [referenceColumn]
            );
            if (primaryColumnCheck.length === 0) {
                throw new Error(`La colonne '${referenceColumn}' n'existe pas dans la table 'General_Primary_Tables'.`);
            }

            // Vérification si la colonne clé étrangère existe dans la table enfant
            const [existingForeignKeyColumn] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE table_id = ? AND attribute_name = ?",
                [childTableId, foreignKeyColumn]
            );
            if (existingForeignKeyColumn.length === 0) {
                throw new Error(`La colonne '${foreignKeyColumn}' n'existe pas dans la table '${childTable}'.`);
            }

            // Ajouter la clé étrangère dans 'General_Foreign_Key_Tables'
            await connection.execute(
                "INSERT INTO General_Foreign_Key_Tables (child_table_id, child_column, reference_table_id, reference_column, constraint_name) VALUES (?, ?, ?, ?, ?)",
                [childTableId, foreignKeyColumn, referenceTableId, referenceColumn, `fk_${foreignKeyColumn}_${referenceColumn}`]
            );

            // Marquer l'attribut comme clé étrangère dans General_Attribute_Tables
            await connection.execute(
                "UPDATE General_Attribute_Tables SET is_foreign_key = 1 WHERE attribute_name = ? AND table_id = ?",
                [foreignKeyColumn, childTableId]
            );

            resultMessage = `La clé étrangère '${foreignKeyColumn}' a été ajoutée à la table '${actualChildTableName}' en référence à la colonne '${referenceColumn}' dans la table '${referenceTable}'.`;
            queryMessage = `INSERT INTO General_Foreign_Key_Tables (child_table_id, child_column, reference_table_id, reference_column, constraint_name) VALUES (${childTableId}, '${foreignKeyColumn}', ${referenceTableId}, '${referenceColumn}', 'fk_${foreignKeyColumn}_${referenceColumn}');`;

            // Fermer la connexion
            await connection.end();

        } catch (error) {
            errorMessage = error.message;
        }

        // Retourner la réponse
        res.status(200).json({
            resultMessage,
            errorMessage,
            queryMessage
        });
    });

    // Endpoint REMOVE FOREIGN KEY
    router.post('/removeFK', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('DELETE FOREIGN KEY ') || !query.includes(' FROM ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' FROM ');
            const attributeDetails = parts[0].replace('DELETE FOREIGN KEY ', '').trim(); // Détails de l'attribut
            const tableName = parts[1].trim(); // Nom de la table

            // Validation des détails de l'attribut et du nom de la table
            const attributeName = attributeDetails.trim();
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

            // Vérification si l'attribut existe et a une clé étrangère
            const [existingAttribute] = await connection.execute(
                "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND table_id = ? AND is_foreign_key = 1",
                [attributeName, tableId]
            );
            if (existingAttribute.length === 0) {
                throw new Error(`L'attribut '${attributeName}' dans la table '${tableName}' n'est pas une clé étrangère.`);
            }

            // Récupérer l'ID de la clé étrangère dans General_Foreign_Tables
            const foreignKeyId = existingAttribute[0].foreign_key_id;
            if (!foreignKeyId) {
                throw new Error(`Clé étrangère pour '${attributeName}' non trouvée dans General_Foreign_Tables.`);
            }

            // Supprimer l'entrée dans General_Foreign_Tables
            await connection.execute(
                "DELETE FROM General_Foreign_Tables WHERE id = ?",
                [foreignKeyId]
            );

            // Mettre à jour l'attribut pour retirer la clé étrangère dans General_Attribute_Tables
            await connection.execute(
                "UPDATE General_Attribute_Tables SET is_foreign_key = 0 WHERE attribute_name = ? AND table_id = ?",
                [attributeName, tableId]
            );

            resultMessage = `La clé étrangère de l'attribut '${attributeName}' a été supprimée dans la table '${tableName}' et l'entrée a été supprimée de General_Foreign_Tables.`;
            queryMessage = `UPDATE General_Attribute_Tables SET is_foreign_key = 0 WHERE attribute_name = '${attributeName}' AND table_id = ${tableId}; DELETE FROM General_Foreign_Tables WHERE id = ${foreignKeyId};`;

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

    // Endpoint pour renommer une clé étrangère dans General_Attribute_Tables, General_Foreign_Tables et General_Value_Tables
    router.post('/renameFK', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('RENAME FOREIGN KEY ') || !query.includes(' TO ') || !query.includes(' IN ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' TO ');
            if (parts.length < 2) {
                throw new Error('Syntax Error: La requête doit inclure "TO" pour le nouveau nom');
            }

            const attributeDetails = parts[0].replace('RENAME FOREIGN KEY ', '').trim(); // Nom actuel de la clé étrangère
            const newForeignKeyName = parts[1].split(' IN ')[0].trim(); // Nouveau nom de la clé étrangère
            const tableNamePart = parts[1].split(' IN ')[1].trim(); // Table dans laquelle se trouve la clé étrangère

            if (!attributeDetails || !newForeignKeyName || !tableNamePart) {
                throw new Error('Syntax Error: Nom de la clé étrangère ou de la table manquant');
            }

            // Validation des noms d'attribut, de clé étrangère et de table
            const attributeName = attributeDetails.trim();
            const tableName = tableNamePart.trim();
            
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(attributeName) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(tableName) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(newForeignKeyName)) {
                throw new Error('Syntax Error: Nom invalide pour l\'attribut, la clé étrangère ou la table');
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

            // Vérification si l'attribut existe et est une clé étrangère
            const [existingForeignKey] = await connection.execute(
                "SELECT * FROM General_Foreign_Tables WHERE column_name = ? AND table_name = ? AND is_foreign_key = 1",
                [attributeName, tableId]
            );
            if (existingForeignKey.length === 0) {
                throw new Error(`L'attribut '${attributeName}' dans la table '${tableName}' n'est pas une clé étrangère.`);
            }

            const foreignKeyId = existingForeignKey[0].foreign_key_id;
            if (!foreignKeyId) {
                throw new Error(`Clé étrangère pour '${attributeName}' non trouvée dans General_Foreign_Tables.`);
            }

            // Mettre à jour la clé étrangère dans General_Attribute_Tables
            

            

            // Mettre à jour la clé étrangère dans General_Value_Tables
            

            resultMessage = `UPDATE General_Foreign_Tables SET attribute_name = '${attributeName}' WHERE column_name =  '${newForeignKeyName}' `;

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
        
    return router;
};