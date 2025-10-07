import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import '../App.css';

const Header = () => {
    const location = useLocation();
    const [userData, setUserData] = useState(null);

    useEffect(() => {
        getData();
    }, [location]);

    const getData = async () => {
        const data = await JSON.parse(sessionStorage.getItem('userData'));
        if (data && data.isLoggedIn) {
            setUserData(data.userData);
        }
    };

    if (location.pathname === '/login' || location.pathname === '/signup') {
        return null;
    }

    return (
        <div className="sidebar">
            <div className="sidebar-logo">
                <i className="fas fa-briefcase logo-icon"></i>
                <span className="logo-text">Meta-SQL</span>
            </div>
            <ul className="sidebar-links">
                <li>
                    <Link to="/db" className={location.pathname === '/db' ? 'active' : ''}>Data Base</Link>
                </li>
                <li>
                    <Link to="/tab" className={location.pathname === '/tab' ? 'active' : ''}>Table</Link>
                </li>
                <li>
                    <Link to="/att" className={location.pathname === '/att' ? 'active' : ''}>Attribute</Link>
                </li>
                <li>
                    <Link to="/val" className={location.pathname === '/val' ? 'active' : ''}>Value</Link>
                </li>
                <li>
                    <Link to="/pk" className={location.pathname === '/pk' ? 'active' : ''}>Primary Key</Link>
                </li>
                <li>
                    <Link to="/fk" className={location.pathname === '/fk' ? 'active' : ''}>Foriegn Key</Link>
                </li>
            </ul>
            <ul className="sidebar-links-profile">
                {userData ? (
                    <li className="sidebar-profile">
                        <Link to="/" className={location.pathname === '/' ? 'active' : ''} style={{ display: 'flex' }}>
                            <img src={require('../Img/img1.png')} alt="Profile" className="profile-photo-circle" />
                            <span className="username">{userData.name}</span>
                        </Link>
                    </li>
                ) : null}
            </ul>
        </div>
    );
};

export default Header;