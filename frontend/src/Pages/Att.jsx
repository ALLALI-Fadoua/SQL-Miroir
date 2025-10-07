import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import '../App.css';
import { toast } from 'react-toastify';

const ATT = () => {
    const [tablesWithAttributes, setTablesWithAttributes] = useState([]);
    const [loading, setLoading] = useState(false);

    const location = useLocation();
    const navigate = useNavigate();
    const { resultMessage, tablesWithAttributesData } = location.state || {};

    // Fonction pour récupérer les tables avec leurs attributs
    const fetchTablesWithAttributes = async () => {
        setLoading(true);
        try {
            const response = await axios.post('http://localhost:3000/api/att/showAtt', {
                query: 'SHOW ATTRIBUTES;'
            });

            // Vérifie la réponse
            console.log("Données reçues du serveur:", response.data);

            if (response.data.tablesWithAttributes) {
                const reversedTablesWithAttributes = [...response.data.tablesWithAttributes].reverse();
                setTablesWithAttributes(reversedTablesWithAttributes);
                toast.success('Tables et attributs récupérés avec succès !');
            } else {
                toast.error('Aucune table avec attributs trouvée.');
            }
        } catch (error) {
            console.error('Erreur lors de la récupération des tables et attributs:', error);
            toast.error(`Erreur lors de la récupération des tables et attributs: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (tablesWithAttributesData && tablesWithAttributesData.length > 0) {
            setTablesWithAttributes(tablesWithAttributesData);
        } else {
            fetchTablesWithAttributes();
        }
    }, [tablesWithAttributesData]);

    const handleBackClick = () => {
        navigate('/sql');
    };

    return (
        <div className="db-container">
            <h2 className="db-header">List of Tables with Attributes</h2>

            {resultMessage && (
                <div className="sql-result">
                    <h3>Internal Query:</h3>
                    <p>{resultMessage}</p>
                </div>
            )}

            {loading ? (
                <p>Loading tables with attributes...</p>
            ) : (
                <table className="db-table">
                    <thead>
                        <tr>
                            <th>Table Name</th>
                            <th>Attribute Name</th>
                        </tr>
                    </thead>
                    <tbody>
                        {tablesWithAttributes.length > 0 ? (
                            tablesWithAttributes.map((table, index) => (
                                <tr key={index}>
                                    <td>{table.table_name}</td>
                                    <td>{table.attribute_name}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="2">No tables with attributes found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            )}

            {/* Ajouter le bouton de retour */}
            <button onClick={handleBackClick} className="back-button">
                <img src={require('../Img/arriere.png')} alt="Back" className="profile-photo-circle" />
            </button>
        </div>
    );
};

export default ATT;