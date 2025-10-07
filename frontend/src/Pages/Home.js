import React from 'react';
import { Link } from 'react-router-dom';

function Home(){
    return(
        <div>
            <h2 style={{textAlign:'center'}}>Welcome to Job Portal Application!!!</h2>
            <p style={{ textAlign: "center" }}>
                    <Link to="/home" className="toggle-link">Home</Link>
            </p>
        </div>
    )
}

export default Home;