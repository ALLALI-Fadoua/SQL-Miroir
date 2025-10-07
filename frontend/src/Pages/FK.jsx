import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import '../App.css';
import { toast } from 'react-toastify';

const FK = () => {
    const [foreignKeys, setForeignKeys] = useState([]);
    const [loading, setLoading] = useState(false);

    const location = useLocation();
    const navigate = useNavigate();
    const { resultMessage, foreignKeys: fkRecords } = location.state || {};

    const fetchForeignKeys = async () => {
        setLoading(true);
        try {
            const response = await axios.post('http://localhost:3000/api/fk/showFK', {
                query: 'SHOW FOREIGN KEY;',
            });

            if (response.data.foreignKeyRecords) {
                const reversedForeignKeys = [...response.data.foreignKeyRecords].reverse();
                setForeignKeys(reversedForeignKeys);
                toast.success('Clés étrangères récupérées avec succès !');
            } else {
                toast.error('Aucune clé étrangère trouvée.');
            }
        } catch (error) {
            console.error('Erreur lors de la récupération des clés étrangères:', error);
            toast.error('Erreur lors de la récupération des clés étrangères.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (fkRecords && fkRecords.length > 0) {
            setForeignKeys(fkRecords);
        } else {
            fetchForeignKeys();
        }
    }, [fkRecords]);

    const handleBackClick = () => {
        navigate('/sql');
    };

    return (
        <div className="db-container">
            <h2 className="db-header">List of Foreign Keys</h2>

            {resultMessage && (
                <div className="sql-result">
                    <h3>Internal Query:</h3>
                    <p>{resultMessage}</p>
                </div>
            )}

            {loading ? (
                <p>Loading foreign keys...</p>
            ) : (
                <table className="db-table">
                    <thead>
                        <tr>
                            <th>Foreign Key</th>
                        </tr>
                    </thead>
                    <tbody>
                        {foreignKeys.length > 0 ? (
                            foreignKeys.map((fk, index) => (
                                <tr key={index}>
                                    <td>{fk.column_name}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="2">No foreign keys found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            )}

            {/* Ajouter le bouton de retour */}
            <button onClick={handleBackClick} className="back-button">
                <img src={require('../Img/arriere.png')} alt="Profile" className="profile-photo-circle" />
            </button>
        </div>
    );
};

export default FK;