import React from 'react';
import { Link } from 'react-router-dom';

const NotFound = () => {
    return (
        <div style={{ textAlign: 'center', marginTop: '50px' }}>
            <h1 style={{ fontSize: '3em', color: '#ff4757' }}>404 - Page Not Found</h1>
            <p style={{ fontSize: '1.2em' }}>Sorry, the page you are looking for does not exist.</p>
            <Link to="/login" style={{ color: '#007BFF', textDecoration: 'none', margin: '10px' }}>Go to Login</Link>
            <br />
            <Link to="/signup" style={{ color: '#007BFF', textDecoration: 'none', margin: '10px' }}>Go to Signup</Link>
        </div>
    );
};

export default NotFound;
