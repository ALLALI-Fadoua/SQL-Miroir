import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';  
import '../App.css';
import { toast } from 'react-toastify';

const SQL = () => {
    const [query, setQuery] = useState('');
    const [resultMessage, setResultMessage] = useState('');
    const [dbsCreated, setDbsCreated] = useState([]);
    const [errorMessage, setErrorMessage] = useState('');
    const navigate = useNavigate();  

    const handleQueryChange = (event) => {
        setQuery(event.target.value);
    };

    const resetErrorAndShowQuery = (message) => {
        setErrorMessage('');
        setResultMessage(message);
        toast.success('Requête interne exécutée avec succès.');
    };    

    const handleExecuteQuery = async () => {
        let endpoint = '';
        let isRenameQuery = false; // Indicateur pour RENAME DATABASE
        let currentDb = ''; // Variable pour suivre la base utilisée (si applicable)
        
        // Gestion des bases de données
        if (query.startsWith('CREATE DATABASE')) {
            endpoint = 'http://localhost:3000/api/db/createDb';
        } else if (query.startsWith('SHOW DATABASES')) {
            try {
                const response = await axios.post('http://localhost:3000/api/db/showDb', { query });
                if (response.data.generalDbRecords) {
                    const dbs = [...response.data.generalDbRecords].reverse();
                    navigate('/db', { state: { resultMessage: 'SELECT * FROM General_BD_Tables ORDER BY timestamp_insert DESC;', dbsCreated: dbs } });
                } else {
                    toast.error('Aucune base de données trouvée.');
                }
                return;
            } catch (error) {
                const errorMessage = 'Erreur lors de la récupération des bases de données.';
                setErrorMessage(errorMessage);
                toast.error(errorMessage);
                return;
            }
        } else if (query.startsWith('DROP DATABASE ')) {
            endpoint = 'http://localhost:3000/api/db/deleteDb';
        } else if (query.startsWith('RENAME DATABASE')) {
            endpoint = 'http://localhost:3000/api/db/renameDb';
            isRenameQuery = true; // Activer l'indicateur
        } else if (query.startsWith('USE ')) {
            endpoint = 'http://localhost:3000/api/db/useDb';
            try {
                const response = await axios.post(endpoint, { query });
                
                if (response.data.errorMessage) {
                    setErrorMessage(response.data.errorMessage);
                    toast.error(response.data.errorMessage);
                } else {
                    currentDb = query.split(' ')[1].replace(/;$/, '');
                    resetErrorAndShowQuery(response.data.resultMessage);
                }
            } catch (error) {
                const errorMessage = 'Syntax Error: Requête invalide';
                setErrorMessage(errorMessage);
                toast.error(errorMessage);
            }
            return; // Stopper ici car `USE` n'a pas d'effet au-delà
        }
        // Gestion des tables
        else if (query.startsWith('CREATE TABLE')) {
            endpoint = 'http://localhost:3000/api/tab/createTab';
        } else if (query.startsWith('SHOW TABLES;')) { 
            try {
                const response = await axios.post('http://localhost:3000/api/tab/showTab', { query });
        
                if (response.data.tablesAttributesValues) {
                    const tablesAttributesValues = [...response.data.tablesAttributesValues].reverse();
        
                    // Redirection vers la page TAB.jsx avec les données nécessaires
                    navigate('/tab', {
                        state: {
                            resultMessage: response.data.queryMessage,
                            tablesAttributesValues
                        }
                    });
                } else {
                    toast.error('Aucune table, attribut ou valeur trouvée.');
                }
            } catch (error) {
                const errorMessage = 'Erreur lors de la récupération des données.';
                setErrorMessage(errorMessage);
                toast.error(errorMessage);
            }
        } else if (query.startsWith('DROP TABLE ')) {
            endpoint = 'http://localhost:3000/api/tab/dropTab';
        }  else if (query.startsWith('RENAME TABLE ')) {
            endpoint = 'http://localhost:3000/api/tab/renameTab';
        }  else if (query.startsWith('ALTER TABLE ')) {
            endpoint = 'http://localhost:3000/api/tab/alterTab';
        }  else if (query.startsWith('ADD ATTRIBUTE ')) {
            endpoint = 'http://localhost:3000/api/att/addAtt';
        }  else if (query.startsWith('RENAME ATTRIBUTE ')) {
            endpoint = 'http://localhost:3000/api/att/renameAtt';
        } else if (query.startsWith('DELETE ATTRIBUTE ')) {
            endpoint = 'http://localhost:3000/api/att/deleteAtt';
        } else if (query.startsWith('SHOW ATTRIBUTES;')) {
            try {
                const response = await axios.post('http://localhost:3000/api/att/showAtt', { query });
        
                if (response.data.tablesWithAttributes) {
                    const tablesWithAttributes = [...response.data.tablesWithAttributes].reverse();
        
                    // Redirection vers la page TableDetails.jsx avec les données nécessaires
                    navigate('/att', {
                        state: {
                            resultMessage: 'SELECT table_name, attribute_name FROM General_Attribute_Tables ORDER BY table_name;',
                            tablesWithAttributes
                        }
                    });
                } else {
                    toast.error('Aucune table ou attribut trouvé.');
                }
            } catch (error) {
                const errorMessage = 'Erreur lors de la récupération des tables et attributs.';
                setErrorMessage(errorMessage);
                toast.error(errorMessage);
            }
        } else if (query.startsWith('INSERT INTO ')) {
            endpoint = 'http://localhost:3000/api/val/insertVal';
        } else if (query.startsWith('UPDATE ')) {
            endpoint = 'http://localhost:3000/api/val/updateVal';
        } else if (query.startsWith('DELETE FROM ')) {
            endpoint = 'http://localhost:3000/api/val/deleteVal';
        } else if (query.startsWith('SHOW VALUES;')) {
            try {
                const response = await axios.post('http://localhost:3000/api/val/showVal', { query });
        
                if (response.data.attributeWithValueRecords) {
                    const attributesWithValues = [...response.data.attributeWithValueRecords].reverse();
        
                    // Redirection vers la page VAL.jsx avec les données nécessaires
                    navigate('/val', {
                        state: {
                            resultMessage: 'SELECT attributeName, value FROM General_Value_Table ORDER BY id;',
                            attributesWithValues
                        }
                    });
                } else {
                    toast.error('Aucun attribut avec valeur trouvé.');
                }
            } catch (error) {
                const errorMessage = 'Erreur lors de la récupération des valeurs.';
                setErrorMessage(errorMessage);
                toast.error(errorMessage);
            }
        } else if (query.startsWith('CREATE PRIMARY KEY ')) {
            endpoint = 'http://localhost:3000/api/pk/createPK';
        } else if (query.startsWith('ADD PRIMARY KEY ')) {
            endpoint = 'http://localhost:3000/api/pk/addPK';
        } else if (query.startsWith('REMOVE PRIMARY KEY ')) {
            endpoint = 'http://localhost:3000/api/pk/removePK';
        } else if (query.startsWith('SELECT ')) {
            endpoint = 'http://localhost:3000/api/pk/selectPK';
        } else if (query.startsWith('CREATE FOREIGN KEY ')) {
            endpoint = 'http://localhost:3000/api/fk/createFK';
        } else if (query.startsWith('SHOW PRIMARY KEY')) {
            try {
                // Envoyer la requête sans point-virgule ou avec un point-virgule
                const response = await axios.post('http://localhost:3000/api/pk/showPK', { query: query.trim() });
        
                if (response.data.primaryKeyRecords) {
                    const primaryKeys = [...response.data.primaryKeyRecords].reverse();
                    navigate('/pk', { state: { resultMessage: 'SELECT * FROM General_Primary_Tables WHERE is_primary_key = 1 ORDER BY timestamp_insert', pkRecords: primaryKeys } });
                } else {
                    toast.error('Aucune clé primaire trouvée.');
                }
                return;
            } catch (error) {
                const errorMessage = 'Erreur lors de la récupération des clés primaires.';
                setErrorMessage(errorMessage);
                toast.error(errorMessage);
                return;
            }
        } else if (query.startsWith('DELETE FOREIGN KEY ')) {
            endpoint = 'http://localhost:3000/api/fk/removeFK';
        } else if (query.startsWith('RENAME FOREIGN KEY ')) {
            endpoint = 'http://localhost:3000/api/fk/renameFK';
        } else if (query.startsWith('SHOW FOREIGN KEY')) {
            try {
                const response = await axios.post('http://localhost:3000/api/fk/showFK', { query });
                if (response.data.foreignKeyRecords) {
                    const foreignKeys = [...response.data.foreignKeyRecords].reverse();
                    navigate('/fk', { state: { resultMessage: 'SELECT * FROM General_Foreign_Tables WHERE is_foreign_key = 1 ORDER BY timestamp_insert;', foreignKeys } });
                } else {
                    toast.error('Aucune clé étrangère trouvée.');
                }
                return;
            } catch (error) {
                const errorMessage = 'Erreur lors de la récupération des clés étrangères.';
                setErrorMessage(errorMessage);
                toast.error(errorMessage);
                return;
            }
        }                                
        // Requête invalide
        else {
            toast.error('Syntax Error: Requête invalide');
            return;
        }
    
        try {
            const response = await axios.post(endpoint, { query });
    
            setErrorMessage('');
            setResultMessage('');
            setDbsCreated([]);
    
            if (response.data.errorMessage) {
                setErrorMessage(response.data.errorMessage);
                toast.error(response.data.errorMessage);
            } else {
                const internalQuery = response.data.queryMessage || 'Requête exécutée avec succès.';
                
                if (isRenameQuery) {
                    resetErrorAndShowQuery(internalQuery);
                } else {
                    setResultMessage(internalQuery);
                    toast.success('Requête exécutée avec succès.');
                }
    
                setDbsCreated(response.data.generalDbRecords ? response.data.generalDbRecords.reverse() : []);
            }
        } catch (error) {
            const errorMessage = 'Erreur interne lors de l\'exécution de la requête.';
            
            if (isRenameQuery) {
                resetErrorAndShowQuery(errorMessage);
            } else {
                setErrorMessage(errorMessage);
                toast.error(errorMessage);
            }
        }
    };        

    return (
        <div className="sql-container">
            <h2 className="sql-header">SQL Query Interface</h2>
            <textarea className="sql-textarea" value={query} onChange={handleQueryChange} placeholder="Enter your SQL query here" rows="10" cols="80" />
            <br />
            <button className="sql-btn" onClick={handleExecuteQuery}>Execute</button>
    
            {resultMessage && !errorMessage && (
                <div className="sql-result">
                    <h3>Internal Query:</h3>
                    {/* Nettoyer les espaces avant et après la requête */}
                    <pre className="centered-query">
                        {resultMessage.split('\n').map(line => line.trim()).join('\n')}
                    </pre>  {/* Appliquer la classe ici */}
                </div>
            )}
    
            {errorMessage && (
                <div className="sql-error">
                    <h3>Error :</h3>
                    <p>{errorMessage}</p>
                </div>
            )}
        </div>
    );
};

export default SQL;