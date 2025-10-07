import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import '../App.css';
import { toast } from 'react-toastify';

const PK = () => {
    const [primaryKeys, setPrimaryKeys] = useState([]);
    const [loading, setLoading] = useState(false);

    const location = useLocation();
    const navigate = useNavigate();
    const { resultMessage, pkRecords } = location.state || {};

    const fetchPrimaryKeys = async () => {
        setLoading(true);
        try {
            const response = await axios.post('http://localhost:3000/api/pk/showPK', {
                query: 'SHOW PRIMARY KEY;',
            });

            if (response.data.primaryKeyRecords) {
                const primaryKeyNames = response.data.primaryKeyRecords.map((record) => record.column_name);
                setPrimaryKeys(primaryKeyNames);
                toast.success('Clés primaires récupérées avec succès !');
            } else {
                toast.error('Aucune clé primaire trouvée.');
            }
        } catch (error) {
            console.error('Erreur lors de la récupération des clés primaires:', error);
            toast.error('Erreur lors de la récupération des clés primaires.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (pkRecords && pkRecords.length > 0) {
            const primaryKeyNames = pkRecords.map((record) => record.column_name);
            setPrimaryKeys(primaryKeyNames);
        } else {
            fetchPrimaryKeys();
        }
    }, [pkRecords]);

    const handleBackClick = () => {
        navigate('/sql');
    };

    return (
        <div className="db-container">
            <h2 className="db-header">List of Primary Keys</h2>

            {resultMessage && (
                <div className="sql-result">
                    <h3>Internal Query:</h3>
                    <p>{resultMessage}</p>
                </div>
            )}

            {loading ? (
                <p>Loading primary keys...</p>
            ) : (
                <table className="db-table">
                    <thead>
                        <tr>
                            <th>Primary Key Name</th>
                        </tr>
                    </thead>
                    <tbody>
                        {primaryKeys.length > 0 ? (
                            primaryKeys.map((pk, index) => (
                                <tr key={index}>
                                    <td>{pk}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="1">No primary keys found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            )}

            <button onClick={handleBackClick} className="back-button">
                <img src={require('../Img/arriere.png')} alt="Profile" className="profile-photo-circle" />
            </button>
        </div>
    );
};

export default PK;