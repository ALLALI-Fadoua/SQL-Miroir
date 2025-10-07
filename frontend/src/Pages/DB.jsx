import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';  // Import de useNavigate
import '../App.css';
import { toast } from 'react-toastify';

const DB = () => {
    const [databases, setDatabases] = useState([]);
    const [loading, setLoading] = useState(false);

    const location = useLocation();
    const navigate = useNavigate();  // Utilisation de useNavigate pour la redirection
    const { resultMessage, dbsCreated } = location.state || {};  

    const fetchDatabases = async () => {
        setLoading(true);
        try {
            const response = await axios.post('http://localhost:3000/api/db/showDb', {
                query: 'SHOW DATABASES;',
            });

            if (response.data.generalDbRecords) {
                const reversedDatabases = [...response.data.generalDbRecords].reverse();
                setDatabases(reversedDatabases);
                toast.success('Bases de données récupérées avec succès !');
            } else {
                toast.error('Aucune base de données trouvée.');
            }
        } catch (error) {
            console.error('Erreur lors de la récupération des bases de données:', error);
            toast.error('Erreur lors de la récupération des bases de données.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (dbsCreated && dbsCreated.length > 0) {
            setDatabases(dbsCreated);
        } else {
            fetchDatabases();
        }
    }, [dbsCreated]);

    // Fonction pour rediriger vers SQL.js
    const handleBackClick = () => {
        navigate('/sql');  // Redirection vers la page SQL.js
    };

    return (
        <div className="db-container">
            <h2 className="db-header">List of Databases</h2>

            {resultMessage && (
                <div className="sql-result">
                    <h3>Internal Query:</h3>
                    <p>{resultMessage}</p>
                </div>
            )}

            {loading ? (
                <p>Loading databases...</p>
            ) : (
                <table className="db-table">
                    <thead>
                        <tr>
                            <th>Databases</th>
                        </tr>
                    </thead>
                    <tbody>
                        {databases.length > 0 ? (
                            databases.map((db, index) => (
                                <tr key={index}>
                                    <td>{db.db_name}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="2">No database found.</td>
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

export default DB;
