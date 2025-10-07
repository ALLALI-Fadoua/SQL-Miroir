import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import '../App.css';
import { toast } from 'react-toastify';

const VAL = () => {
    const [attributesWithValues, setAttributesWithValues] = useState([]);
    const [loading, setLoading] = useState(false);

    const location = useLocation();
    const navigate = useNavigate();
    const { resultMessage, attributesWithValues: attrValues } = location.state || {};

    // Fonction pour récupérer les attributs avec leurs valeurs
    const fetchAttributesWithValues = async () => {
        setLoading(true);
        try {
            const response = await axios.post('http://localhost:3000/api/val/showVal', {
                query: 'SHOW VALUES;'
            });

            // Vérifie la réponse
            console.log("Données reçues du serveur:", response.data);

            if (response.data.attributeWithValueRecords) {
                const reversedAttributesWithValues = [...response.data.attributeWithValueRecords].reverse();
                setAttributesWithValues(reversedAttributesWithValues);
                toast.success('Attributs et valeurs récupérés avec succès !');
            } else {
                toast.error('Aucun attribut avec valeur trouvé.');
            }
        } catch (error) {
            console.error('Erreur lors de la récupération des attributs et valeurs:', error);
            toast.error(`Erreur lors de la récupération des attributs et valeurs: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (attrValues && attrValues.length > 0) {
            setAttributesWithValues(attrValues);
        } else {
            fetchAttributesWithValues();
        }
    }, [attrValues]);

    const handleBackClick = () => {
        navigate('/sql');
    };

    return (
        <div className="db-container">
            <h2 className="db-header">List of Attributes with Values</h2>

            {resultMessage && (
                <div className="sql-result">
                    <h3>Internal Query:</h3>
                    <p>{resultMessage}</p>
                </div>
            )}

            {loading ? (
                <p>Loading attributes with values...</p>
            ) : (
                <table className="db-table">
                    <thead>
                        <tr>
                            <th>Attribute Name</th>
                            <th>Attribute Value</th>
                        </tr>
                    </thead>
                    <tbody>
                        {attributesWithValues.length > 0 ? (
                            attributesWithValues.map((attribute, index) => (
                                <tr key={index}>
                                    <td>{attribute.attributeName}</td>
                                    <td>{attribute.value}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="2">No attributes with values found.</td>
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

export default VAL;