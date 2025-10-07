import { Router } from 'express';
import mysql from 'mysql2/promise';

export default () => {
    let router = Router();

    // Endpoint INSERT VALUE
    router.post("/insertVal", async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';
        let dbName = '';  // Définir dbName ici

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('INSERT INTO ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Log pour vérifier la requête reçue
            console.log('Requête reçue:', query);

            const regex = /INSERT INTO (\w+) \((.*?)\) VALUES \((.*?)\)/;
            const match = query.match(regex);

            if (!match) {
                throw new Error('Syntax Error: Requête INSERT mal formée');
            }

            const tableName = match[1];
            const attributes = match[2].split(',').map(attr => attr.trim());
            const values = match[3].split(',').map(value => value.trim().replace(/'/g, ''));

            // Validation du nom de la table
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(tableName)) {
                throw new Error('Syntax Error: Nom de la table invalide');
            }

            // Connexion à la base de données
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });

            // Vérification si une base de données est active
            const [activeDb] = await connection.execute("SELECT id, db_name FROM General_BD_Tables WHERE is_used = 1");
            if (activeDb.length === 0) {
                throw new Error('Aucune base de données active.');
            }
            const dbId = activeDb[0].id;
            dbName = activeDb[0].db_name;  // Définir dbName avec la base active

            // Vérification de l'existence de la table
            const [existingTable] = await connection.execute(
                "SELECT id FROM General_Table_Tables WHERE table_name = ? AND db_id = ?",
                [tableName, dbId]
            );
            if (existingTable.length === 0) {
                throw new Error(`Table '${tableName}' inexistante.`);
            }
            const tableId = existingTable[0].id;

            // Récupération des attributs existants de la table
            const [existingAttributes] = await connection.execute(
                "SELECT attribute_name FROM General_Attribute_Tables WHERE table_id = ?",
                [tableId]
            );
            const attributeNames = existingAttributes.map(attr => attr.attribute_name);

            // Vérification que tous les attributs sont présents dans la requête
            if (attributeNames.length !== attributes.length) {
                throw new Error(`Tous les attributs de la table '${tableName}' doivent être fournis.`);
            }

            // Vérification que tous les attributs spécifiés existent et que les valeurs ne sont pas vides
            for (let i = 0; i < attributes.length; i++) {
                const attribute = attributes[i];
                const value = values[i];

                if (!attributeNames.includes(attribute)) {
                    throw new Error(`Attribut '${attribute}' inexistant dans la table '${tableName}'.`);
                }

                if (value === '' || value === null) {
                    throw new Error(`La valeur pour l'attribut '${attribute}' ne peut pas être vide.`);
                }
            }

            // Construction de la requête interne pour chaque attribut
            const internalQueries = [];
            for (let i = 0; i < attributes.length; i++) {
                const attributeName = attributes[i];
                const value = values[i];
                const insertQuery = `INSERT INTO General_Value_Table (dbName, tableName, attributeName, value) VALUES ('${dbName}', '${tableName}', '${attributeName}', '${value}')`;
                internalQueries.push(insertQuery);
            }

            // Exécuter toutes les requêtes internes à la fois
            await connection.beginTransaction(); // Démarrer la transaction pour exécuter toutes les requêtes ensemble
            for (const insertQuery of internalQueries) {
                await connection.execute(insertQuery);
            }
            await connection.commit(); // Valider la transaction

            await connection.end();

            // Retourner toutes les requêtes internes exécutées dans la réponse
            resultMessage = `Les valeurs ont été insérées dans la table '${tableName}' de la base de données '${dbName}'.`;

            // Afficher chaque requête interne sur une nouvelle ligne
            queryMessage = internalQueries.join('\n'); // Utilisation de '\n' pour séparer les requêtes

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

    // Endpoint UPDATE VALUE
    router.post("/updateVal", async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';
        let dbName = '';
    
        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('UPDATE ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            console.log('Requête reçue:', query);

            const regex = /UPDATE (\w+) SET (.*?) WHERE (.*)/;
            const match = query.match(regex);

            if (!match) {
                throw new Error('Syntax Error: Requête UPDATE mal formée');
            }

            const tableName = match[1];
            const setClause = match[2];
            const whereClause = match[3];

            // Connexion à la base de données
            const connection = await mysql.createConnection({ host: 'localhost', user: 'root', database: 'metadonnees' });

            // Vérification si une base de données est active
            const [activeDb] = await connection.execute("SELECT id, db_name FROM General_BD_Tables WHERE is_used = 1");
            if (activeDb.length === 0) {
                throw new Error('Aucune base de données active.');
            }
            const dbId = activeDb[0].id;
            dbName = activeDb[0].db_name;

            // Vérification de l'existence de la table
            const [existingTable] = await connection.execute(
                "SELECT id FROM General_Table_Tables WHERE table_name = ? AND db_id = ?",
                [tableName, dbId]
            );
            if (existingTable.length === 0) {
                throw new Error(`Table '${tableName}' inexistante.`);
            }
            const tableId = existingTable[0].id;

            // Extraction des clauses SET et WHERE
            const setClauses = setClause.split(',').map(part => part.trim());
            const whereConditions = whereClause.split('AND').map(condition => condition.trim());

            // Vérification de chaque condition WHERE
            const whereAttributes = {};
            for (const condition of whereConditions) {
                const [attribute, value] = condition.split('=').map(part => part.trim().replace(/['"]/g, ''));
                whereAttributes[attribute] = value;
            }

            // Récupération des attributs existants de la table
            const [existingAttributes] = await connection.execute(
                "SELECT attribute_name FROM General_Attribute_Tables WHERE table_id = ?",
                [tableId]
            );
            const attributeNames = existingAttributes.map(attr => attr.attribute_name);

            // Préparation des requêtes internes et des vérifications
            const internalQueries = [];
            let allValuesEqual = true;

            for (let clause of setClauses) {
                const [attribute, value] = clause.split('=').map(part => part.trim().replace(/['"]/g, ''));

                if (!attributeNames.includes(attribute)) {
                    throw new Error(`Attribut '${attribute}' inexistant dans la table '${tableName}'.`);
                }

                // Vérifier la valeur actuelle dans la base
                const [existingValueRow] = await connection.execute(
                    `SELECT id, value FROM General_Value_Table WHERE dbName = ? AND tableName = ? AND attributeName = ? AND value = ?`,
                    [dbName, tableName, attribute, whereAttributes[attribute]]  // Utilisation correcte de whereAttributes[attribute]
                );

                if (existingValueRow.length === 0) {
                    throw new Error(`Aucune ligne trouvée pour l'attribut '${attribute}' avec la valeur '${whereAttributes[attribute]}' dans la table '${tableName}'.`);
                }

                const currentValue = existingValueRow[0].value;
                const rowId = existingValueRow[0].id;

                // Comparer les valeurs
                if (currentValue !== value) {
                    allValuesEqual = false;

                    // Construire la requête UPDATE
                    const updateQuery = `UPDATE General_Value_Table SET value = '${value}' WHERE id = '${rowId}'`;
                    internalQueries.push(updateQuery);
                }
            }

            // Si toutes les valeurs sont déjà égales
            if (allValuesEqual) {
                resultMessage = "Aucune mise à jour nécessaire. Toutes les valeurs étaient déjà égales.";
            } else {
                // Exécuter les mises à jour
                await connection.beginTransaction();
                for (const updateQuery of internalQueries) {
                    await connection.execute(updateQuery);
                }
                await connection.commit();

                resultMessage = `Les valeurs ont été mises à jour dans la table '${tableName}' de la base de données '${dbName}'.`;
                queryMessage = internalQueries.join('\n');
            }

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

    // Endpoint DELETE VALUE
    router.post('/deleteVal', async (req, res) => {
        const { query } = req.body;
        let resultMessage = '';
        let errorMessage = null;
        let queryMessage = '';

        try {
            // Vérification de la syntaxe de la requête
            if (!query.startsWith('DELETE FROM ') || !query.includes(' = ')) {
                throw new Error('Syntax Error: Requête invalide');
            }

            // Extraction des parties de la requête
            const parts = query.replace(/;$/, '').trim().split(' WHERE ');
            const attributeDetails = parts[0].replace('DELETE FROM ', '').trim(); // Détails de l'attribut et de la valeur
            const value = parts[1].trim(); // Valeur à comparer

            // Validation du nom de l'attribut et de la valeur
            const [attributeName] = attributeDetails.split(' ');
            if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(attributeName)) {
                throw new Error('Syntax Error: Nom de l\'attribut invalide');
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
                "SELECT * FROM General_Table_Tables WHERE db_id = ?",
                [dbId]
            );
            if (existingTable.length === 0) {
                throw new Error(`Aucune table trouvée dans la base de données active '${dbName}'.`);
            }

            // Recherche de l'attribut dans la table
            const [existingAttribute] = await connection.execute(
                "SELECT * FROM General_Value_Tables WHERE attribute_name = ?",
                [attributeName]
            );
            if (existingAttribute.length === 0) {
                throw new Error(`L'attribut '${attributeName}' n'existe pas.`);
            }

            // Suppression de la ligne où la valeur correspond à la condition
            const [deletedRow] = await connection.execute(
                "DELETE FROM General_Value_Tables WHERE attribute_name = ?",
                [attributeName, value]
            );

            if (deletedRow.affectedRows === 0) {
                throw new Error('Aucune ligne trouvée avec cette valeur.');
            }

            resultMessage = `La ligne avec l'attribut '${attributeName}' et la valeur '${value}' a été supprimée avec succès.`;
            queryMessage = `DELETE FROM General_Value_Tables WHERE attribute_name = '${attributeName}' AND value = '${value}';`;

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
        
    // ENDPOINT SHOW VALUE
    router.post('/showVal', async (req, res) => {
        const { query } = req.body;
    
        // Validation de la syntaxe
        if (!query.trim().toUpperCase().startsWith('SHOW VALUES;')) {
            return res.status(400).json({ errorMessage: 'Syntax Error: Requête invalide' });
        }
    
        try {
            const connection = await mysql.createConnection({
                host: 'localhost',
                user: 'root',
                password: '',
                database: 'metadonnees'
            });
    
            // Requête pour afficher les attributs et leurs valeurs
            const [attributeWithValueRecords] = await connection.execute(`
                SELECT attributeName, value 
                FROM General_Value_Table
                ORDER BY id;
            `);
    
            // Vérification des résultats
            console.log('Attributs et valeurs récupérés:', attributeWithValueRecords);
    
            await connection.end();
    
            // Renvoi des données en réponse
            res.status(200).json({
                attributeWithValueRecords,
                queryMessage: `SELECT * FROM General_Value_Table ORDER BY id;`
            });
        } catch (error) {
            console.error('Erreur lors de l\'exécution de la requête:', error);
            res.status(500).json({
                errorMessage: 'Erreur lors de l\'exécution de la requête',
                error: error.message
            });
        }
    });   
    
    return router;
}