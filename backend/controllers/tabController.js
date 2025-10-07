import { Router } from 'express';
import mysql from 'mysql2/promise';


const tabController = () => {
    const router = Router();

    // Liste des types valides de MySQL pour la validation des champs (sans les arguments)
    const validMySQLTypes = [
        'INT', 'VARCHAR', 'TEXT', 'DATE', 'DATETIME', 'BOOLEAN', 'FLOAT', 'DOUBLE', 'DECIMAL', 'CHAR', 'BLOB', 'TIME', 'TIMESTAMP'
    ];

    // Endpoint pour créer une table tout en vérifiant l'unicité du nom dans la base de données mère
    router.post('/createTab', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';
        let foreignKeyData = null;

        try {
            // Vérification de la syntaxe
            if (!query.startsWith('CREATE TABLE ') || !query.endsWith(';')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction du nom de la table et de la définition des attributs
            let tableName = query.split(' ')[2].replace(/\(.*\);$/, '').trim();
            let attributes = query.match(/\((.*?)\)/s); // Capturer tout ce qui est entre parenthèses
            if (!attributes || attributes[1].trim().length === 0) {
                throw new Error('Syntax Error: La table doit contenir au moins un attribut.');
            }

            // Validation des attributs
            const attributeDefinitions = attributes[1].split(',').map(attr => attr.trim());
            let autoIncrementCount = 0; // Compteur pour AUTO_INCREMENT
            let primaryKeyCount = 0; // Compteur pour PRIMARY KEY

            for (let attr of attributeDefinitions) {
                const parts = attr.split(' ').map(part => part.trim());
                const fieldName = parts[0];
                const fieldType = parts[1];
                const options = parts.slice(2).join(' ');

                // Vérification des noms et types des champs
                if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(fieldName)) {
                    throw new Error(`Syntax Error: Nom de champ '${fieldName}' invalide`);
                }

                const baseType = fieldType.replace(/\([0-9,]+\)/, '');
                if (!validMySQLTypes.includes(baseType.toUpperCase())) {
                    throw new Error(`Syntax Error: Type de champ '${fieldType}' invalide`);
                }

                if (options.includes('AUTO_INCREMENT')) {
                    if (autoIncrementCount > 0) {
                        throw new Error('Syntax Error: Seul un champ peut avoir l\'option AUTO_INCREMENT.');
                    }
                    autoIncrementCount++;
                    if (!options.includes('PRIMARY KEY')) {
                        throw new Error('Syntax Error: Le champ avec AUTO_INCREMENT doit être une clé primaire.');
                    }
                }

                // Vérifier qu'il n'y a qu'une seule clé primaire
                if (options.includes('PRIMARY KEY')) {
                    primaryKeyCount++;
                    if (primaryKeyCount > 1) {
                        throw new Error('Syntax Error: Une table ne peut avoir qu\'une seule clé primaire.');
                    }
                }

                // Vérification de la clé étrangère
                if (options.includes('FOREIGN KEY')) {
                    const foreignKey = options.match(/FOREIGN KEY \((.*?)\) REFERENCES (\w+)\((.*?)\)/);
                    
                    if (foreignKey) {
                        const foreignKeyColumn = foreignKey[1];
                        const referenceTable = foreignKey[2];
                        const referenceColumn = foreignKey[3] || 'id';

                        foreignKeyData = {
                            column: foreignKeyColumn,
                            referenceTable: referenceTable,
                            referenceColumn: referenceColumn
                        };
                    }
                }
            }

            // Connexion à la base de données "metadonnees"
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });

            // Vérification de la base de données active
            const [activeDb] = await connection.execute("SELECT id FROM General_BD_Tables WHERE is_used = 1");
            if (activeDb.length === 0) {
                throw new Error('Aucune base de données active');
            }
            const dbId = activeDb[0].id;

            // Vérification de l'unicité du nom de la table
            const [existingTables] = await connection.execute(
                "SELECT * FROM General_Table_Tables WHERE table_name = ? AND db_id = ?",
                [tableName, dbId]
            );
            if (existingTables.length > 0) {
                throw new Error(`La table '${tableName}' existe déjà dans la base de données sélectionnée.`);
            }

            // Insérer dans General_Table_Tables
            const [tableResult] = await connection.execute(
                "INSERT INTO General_Table_Tables (db_id, table_name, timestamp_insert) VALUES (?, ?, NOW());",
                [dbId, tableName]
            );

            // Récupérer l'ID de la table nouvellement créée
            const tableId = tableResult.insertId;

            // Insérer les attributs associés dans General_Attribute_Tables
            for (let attr of attributeDefinitions) {
                const parts = attr.split(' ').map(part => part.trim());
                const fieldName = parts[0];
                const fieldType = parts[1];
                let isPrimaryKey = 0; // Par défaut, l'attribut n'est pas une clé primaire
                let isForeignKey = 0; // Par défaut, l'attribut n'est pas une clé étrangère

                if (parts.slice(2).join(' ').includes('PRIMARY KEY')) {
                    isPrimaryKey = 1; // Si l'attribut est une clé primaire
                }

                // Si c'est une clé étrangère, on met à jour isForeignKey
                if (foreignKeyData && fieldName === foreignKeyData.column) {
                    isForeignKey = 1; // L'attribut est une clé étrangère
                }

                // Insérer l'attribut avec la valeur de is_primary_key et is_foreign_key
                await connection.execute(
                    "INSERT INTO General_Attribute_Tables (table_id, attribute_name, data_type, is_primary_key, is_foreign_key, timestamp_insert) VALUES (?, ?, ?, ?, ?, NOW());",
                    [tableId, fieldName, fieldType, isPrimaryKey, isForeignKey]
                );

                // Si c'est une clé primaire, insérer aussi dans General_Primary_Tables
                if (isPrimaryKey === 1) {
                    await connection.execute(
                        "INSERT INTO General_Primary_Tables (table_name, column_name, is_primary_key, timestamp_insert) VALUES (?, ?, 1, NOW());",
                        [tableName, fieldName]
                    );
                }

                // Si c'est une clé étrangère, insérer dans General_Foreign_Tables
                if (isForeignKey === 1 && foreignKeyData) {
                    await connection.execute(
                        "INSERT INTO General_Foreign_Tables (table_name, column_name, reference_table, reference_column, timestamp_insert) VALUES (?, ?, ?, ?, NOW());",
                        [tableName, fieldName, foreignKeyData.referenceTable, foreignKeyData.referenceColumn]
                    );
                }
            }

            // Si une clé étrangère existe, l'enregistrer dans la table des attributs
            resultMessage = `Table '${tableName}' créée avec succès avec ses attributs, une clé primaire et potentiellement une clé étrangère.`;
            queryMessage = `INSERT INTO General_Table_Tables (db_id, table_name, timestamp_insert) VALUES (${dbId}, '${tableName}', NOW());`;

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

    router.post('/showTab', async (req, res) => {
        const { query } = req.body;

        // Validation de la syntaxe de la requête
        if (!query.trim().toUpperCase().startsWith('SHOW TABLES;')) {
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

            // Requête SQL pour récupérer les noms de tables, attributs et valeurs
            const [tablesAttributesValues] = await connection.execute(`
                SELECT tableName, attributeName, value
                FROM General_Value_Table
                ORDER BY tableName;
            `);

            await connection.end();

            // Retourner les résultats sous forme de réponse
            res.status(200).json({
                tablesAttributesValues,
                queryMessage: 'SELECT * FROM General_Tables_Table ORDER BY tableName;',
            });
        } catch (error) {
            console.error('Erreur lors de l\'exécution de la requête:', error);
            res.status(500).json({
                errorMessage: 'Erreur lors de l\'exécution de la requête',
                error: error.message,
            });
        }
    }); 

    // Endpoint pour DROP TABLE
    router.post('/dropTab', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe
            if (!query.startsWith('DROP TABLE ') || !query.endsWith(';')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction du nom de la table
            let tableName = query.split(' ')[2].replace(/;$/, '').trim();

            // Validation du nom de la table
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(tableName)) {
                throw new Error("Syntax Error: Requête invalide");
            }

            // Connexion à la base de données "metadonnees"
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });

            // Vérification si la base de données active est sélectionnée
            const [activeDb] = await connection.execute("SELECT id FROM General_BD_Tables WHERE is_used = 1");
            if (activeDb.length === 0) {
                throw new Error('Aucune base de données active');
            }
            const dbId = activeDb[0].id;

            // Vérification si la table existe dans 'General_Table_Tables'
            const [existingTable] = await connection.execute("SELECT * FROM General_Table_Tables WHERE table_name = ? AND db_id = ?", [tableName, dbId]);
            if (existingTable.length === 0) {
                throw new Error(`La table '${tableName}' n'existe pas dans la base de données active.`);
            }

            // Suppression des attributs associés à cette table dans 'General_Attribute_Tables'
            await connection.execute("DELETE FROM General_Attribute_Tables WHERE table_id = ?", [existingTable[0].id]);

            // Suppression de la table dans 'General_Table_Tables'
            await connection.execute("DELETE FROM General_Table_Tables WHERE table_name = ? AND db_id = ?", [tableName, dbId]);

            // Requête interne pour la suppression
            queryMessage = `DELETE FROM General_Attribute_Tables WHERE table_id = '${existingTable[0].id}'; 
                            DELETE FROM General_Table_Tables WHERE table_name = '${tableName}' AND db_id = '${dbId}';`;

            // Message de succès
            resultMessage = `La table '${tableName}' et ses attributs ont été supprimés avec succès.`;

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

    // Endpoint pour RENAME TABLE
    router.post('/renameTab', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('RENAME TABLE ') || !query.includes(' TO ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' TO ');
            const oldTableName = parts[0].replace('RENAME TABLE ', '').trim(); // Ancien nom de la table
            const newTableName = parts[1].trim(); // Nouveau nom de la table

            // Validation des noms de table
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(oldTableName) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(newTableName)) {
                throw new Error('Syntax Error: Nom de table invalide');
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
                [oldTableName, dbId]
            );
            if (existingTable.length === 0) {
                throw new Error(`La table '${oldTableName}' n'existe pas dans la base de données active '${dbName}'.`);
            }

            // Vérification si la nouvelle table existe déjà
            const [existingNewTable] = await connection.execute(
                "SELECT * FROM General_Table_Tables WHERE table_name = ? AND db_id = ?",
                [newTableName, dbId]
            );
            if (existingNewTable.length > 0) {
                throw new Error(`La table '${newTableName}' existe déjà dans la base de données active '${dbName}'.`);
            }

            // Renommer la table dans 'General_Table_Tables'
            await connection.execute(
                "UPDATE General_Table_Tables SET table_name = ? WHERE table_name = ? AND db_id = ?",
                [newTableName, oldTableName, dbId]
            );

            resultMessage = `La table '${oldTableName}' a été renommée en '${newTableName}' dans la base de données '${dbName}'.`;
            queryMessage = `UPDATE General_Table_Tables SET table_name = '${newTableName}' WHERE table_name = '${oldTableName}' AND db_id = ${dbId};`;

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

    // Endpoint pour ALTER TABLE
    router.post('/alterTab', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('ALTER TABLE ') || !query.endsWith(';')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' ');
            const tableName = parts[2]; // Nom de la table

            // Validation du nom de la table
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(tableName)) {
                throw new Error('Syntax Error: Nom de table invalide');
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

            // Déterminer l'opération à effectuer
            if (query.includes('ADD COLUMN')) {
                // Ajouter une colonne
                const columnName = parts[5];  // Nom de la colonne
                const columnType = parts.slice(6).join(' '); // Type de la colonne

                if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(columnName)) {
                    throw new Error('Syntax Error: Nom de colonne invalide');
                }

                // Vérification si une colonne avec le même nom et type existe déjà
                const [existingColumn] = await connection.execute(
                    "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND data_type = ? AND table_id = ?",
                    [columnName, columnType, tableId]
                );
                if (existingColumn.length > 0) {
                    throw new Error(`La colonne '${columnName}' de type '${columnType}' existe déjà dans la table '${tableName}'.`);
                }

                // Ajouter l'attribut dans 'General_Attribute_Tables'
                await connection.execute(
                    "INSERT INTO General_Attribute_Tables (attribute_name, data_type, table_id, nom_foreign_key) VALUES (?, ?, ?, ?)",
                    [columnName, columnType, tableId, null]  // Initialiser nom_foreign_key avec null
                );

                resultMessage = `La colonne '${columnName}' a été ajoutée à la table '${tableName}' dans la base de données '${dbName}'.`;
                queryMessage = `INSERT INTO General_Attribute_Tables (attribute_name, data_type, table_id, nom_foreign_key) VALUES ('${columnName}', '${columnType}', ${tableId}, null);`;

            } else if (query.includes('MODIFY COLUMN')) {
                // Modifier une colonne
                const columnName = parts[5];
                const newType = parts.slice(6).join(' ');

                if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(columnName)) {
                    throw new Error('Syntax Error: Nom de colonne invalide');
                }

                // Vérification si la colonne existe avant modification
                const [existingColumn] = await connection.execute(
                    "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND table_id = ?",
                    [columnName, tableId]
                );
                if (existingColumn.length === 0) {
                    throw new Error(`La colonne '${columnName}' n'existe pas dans la table '${tableName}'.`);
                }

                // Vérification si une colonne avec le nouveau nom et type existe déjà
                const [duplicateColumn] = await connection.execute(
                    "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND data_type = ? AND table_id = ?",
                    [columnName, newType, tableId]
                );
                if (duplicateColumn.length > 0) {
                    throw new Error(`La colonne '${columnName}' de type '${newType}' existe déjà dans la table '${tableName}'.`);
                }

                // Modifier le type dans 'General_Attribute_Tables'
                await connection.execute(
                    "UPDATE General_Attribute_Tables SET data_type = ? WHERE attribute_name = ? AND table_id = ?",
                    [newType, columnName, tableId]
                );

                resultMessage = `La colonne '${columnName}' a été modifiée dans la table '${tableName}' de la base de données '${dbName}'.`;
                queryMessage = `UPDATE General_Attribute_Tables SET data_type = '${newType}' WHERE attribute_name = '${columnName}' AND table_id = ${tableId};`;

            } else if (query.includes('CHANGE COLUMN')) {
                // Renommer une colonne
                const oldName = parts[5];
                const newName = parts[6];
                const newType = parts.slice(7).join(' ');

                if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(oldName) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(newName)) {
                    throw new Error('Syntax Error: Nom de colonne invalide');
                }

                // Vérification si la colonne existe avant changement
                const [existingColumn] = await connection.execute(
                    "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND table_id = ?",
                    [oldName, tableId]
                );
                if (existingColumn.length === 0) {
                    throw new Error(`La colonne '${oldName}' n'existe pas dans la table '${tableName}'.`);
                }

                // Vérification si le nouveau nom de la colonne existe déjà
                const [existingNewName] = await connection.execute(
                    "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND table_id = ?",
                    [newName, tableId]
                );
                if (existingNewName.length > 0) {
                    throw new Error(`Le nouveau nom de colonne '${newName}' existe déjà dans la table '${tableName}'.`);
                }

                // Vérification si une colonne avec le nouveau nom et type existe déjà
                const [duplicateColumn] = await connection.execute(
                    "SELECT * FROM General_Attribute_Tables WHERE attribute_name = ? AND data_type = ? AND table_id = ?",
                    [newName, newType, tableId]
                );
                if (duplicateColumn.length > 0) {
                    throw new Error(`La colonne '${newName}' de type '${newType}' existe déjà dans la table '${tableName}'.`);
                }

                // Renommer l'attribut dans 'General_Attribute_Tables'
                await connection.execute(
                    "UPDATE General_Attribute_Tables SET attribute_name = ?, data_type = ? WHERE attribute_name = ? AND table_id = ?",
                    [newName, newType, oldName, tableId]
                );

                resultMessage = `La colonne '${oldName}' a été renommée en '${newName}' dans la table '${tableName}' de la base de données '${dbName}'.`;
                queryMessage = `UPDATE General_Attribute_Tables SET attribute_name = '${newName}', data_type = '${newType}' WHERE attribute_name = '${oldName}' AND table_id = ${tableId};`;

            } else {
                throw new Error('Opération ALTER TABLE non prise en charge.');
            }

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

export default tabController;
