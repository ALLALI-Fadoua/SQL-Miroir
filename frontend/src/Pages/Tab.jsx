import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import '../App.css';
import { toast } from 'react-toastify';

const TAB = () => {
    const [tablesAttributesValues, setTablesAttributesValues] = useState([]);
    const [loading, setLoading] = useState(false);

    const location = useLocation();
    const navigate = useNavigate();
    const { resultMessage, tablesAttributesValues: stateData } = location.state || {};

    // Fonction pour récupérer les tables, attributs et valeurs
    const fetchTablesAttributesValues = async () => {
        setLoading(true);
        try {
            const response = await axios.post('http://localhost:3000/api/tab/showTab', {
                query: 'SHOW TABLES;'
            });

            console.log("Données reçues du serveur:", response.data);

            if (response.data.tablesAttributesValues) {
                const reversedData = [...response.data.tablesAttributesValues].reverse();
                setTablesAttributesValues(reversedData);
                toast.success('Tables, attributs et valeurs récupérés avec succès !');
            } else {
                toast.error('Aucune donnée trouvée.');
            }
        } catch (error) {
            console.error('Erreur lors de la récupération des données:', error);
            toast.error(`Erreur lors de la récupération des données: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (stateData && stateData.length > 0) {
            setTablesAttributesValues(stateData);
        } else {
            fetchTablesAttributesValues();
        }
    }, [stateData]);

    const handleBackClick = () => {
        navigate('/sql');
    };

    return (
        <div className="db-container">
            <h2 className="db-header">Tables, Attributes, and Values</h2>

            {resultMessage && (
                <div className="sql-result">
                    <h3>Internal Query:</h3>
                    <p>{resultMessage}</p>
                </div>
            )}

            {loading ? (
                <p>Loading data...</p>
            ) : (
                <table className="db-table">
                    <thead>
                        <tr>
                            <th>Table Name</th>
                            <th>Attribute Name</th>
                            <th>Value</th>
                        </tr>
                    </thead>
                    <tbody>
                        {tablesAttributesValues.length > 0 ? (
                            tablesAttributesValues.map((row, index) => (
                                <tr key={index}>
                                    <td>{row.tableName}</td>
                                    <td>{row.attributeName}</td>
                                    <td>{row.value}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="3">No data found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            )}

            {/* Bouton de retour */}
            <button onClick={handleBackClick} className="back-button">
                <img src={require('../Img/arriere.png')} alt="Back" className="profile-photo-circle" />
            </button>
        </div>
    );
};

export default TAB;