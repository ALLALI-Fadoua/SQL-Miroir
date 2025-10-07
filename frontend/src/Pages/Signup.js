import axios from "axios";
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

const SignUp = () => {
    // État pour stocker les valeurs du formulaire
    const [formValues, setFormValues] = useState({
        name: '',    // Modifié de 'username' à 'name'
        email: '',
        mobile: '',
        password: ''
    });      
    
    // État pour stocker les erreurs de validation
    const [formErrors, setFormErrors] = useState({});
    const navigate = useNavigate();

    // Fonction pour valider les champs du formulaire
    const validateForm = () => {
        const errors = {};

        // Validation du champ 'name' (anciennement 'username')
        if (!formValues.name) {
            errors.name = "Name is required";
        } else if (!/^[A-Za-z0-9_]{3,15}$/.test(formValues.name)) {
            errors.name = "Name should be 3-15 characters long and can only contain letters, numbers, and underscores.";
        }

        // Validation de l'email
        if (!formValues.email) {
            errors.email = "Email is required";
        } else if (!/\S+@\S+\.\S+/.test(formValues.email)) {
            errors.email = "Please enter a valid email address";
        }

        // Validation du numéro de mobile
        if (!formValues.mobile) {
            errors.mobile = 'Mobile number is required';
        } else if (!/^\d{10}$/.test(formValues.mobile)) {
            errors.mobile = 'Mobile number should be 10 digits';
        }

        // Validation du mot de passe
        if (!formValues.password) {
            errors.password = 'Password is required';
        }
        return errors;
    };

    // Fonction pour gérer la soumission du formulaire
    const handleSubmit = async (e) => {
        e.preventDefault();  // Empêche le rechargement de la page par défaut
        
        const errors = validateForm();  // Valide les champs du formulaire
        
        if (Object.keys(errors).length === 0) {  // Si aucune erreur de validation
            try {
                // Envoi des données du formulaire au backend
                const response = await axios.post("http://localhost:3000/api/user/register", {
                    name: formValues.name,  // Correspond au champ 'name' dans le backend
                    email: formValues.email,
                    mobile: formValues.mobile,
                    password: formValues.password
                }, {
                    headers: {
                        'Content-Type': 'application/json'  // Définit le type de contenu
                    }
                });

                // Vérifie la réponse du backend
                if (response.data.success) {
                    toast.success(response.data.message || 'Registration successful!');
                    navigate('/home');
                    setFormValues({ name: "", email: "", mobile: "", password: "" });  // Réinitialise le formulaire
                    setFormErrors({});
                } else {
                    toast.error(response.data.message || 'Registration failed!');
                }
            } catch (error) {
                console.error('Error during registration:', error.response?.data || error.message);
                toast.error(error.response?.data?.message || "Something went wrong. Please try again later.");
            }
        } else {
            setFormErrors(errors);  // Met à jour les erreurs d'affichage
        }
    };

    // Fonction pour gérer les changements dans les champs du formulaire
    const handleInputChange = (e) => {
        const { name, value } = e.target;  // Récupère le nom et la valeur du champ
        setFormValues({ ...formValues, [name]: value });  // Met à jour l'état avec la nouvelle valeur
    };

    return (
        <div className="login-container">
            <h2>Sign Up</h2>
            <form onSubmit={handleSubmit}>
                {/* Champ pour le nom */}
                <div className="form-group">
                    <label>Name</label>
                    <input type="text" placeholder="Enter your name" name="name"  /* Correspond à la clé 'name' dans l'état */ value={formValues.name} onChange={handleInputChange}/>
                    {formErrors.name && <span className="error-message">{formErrors.name}</span>}
                </div>

                {/* Champ pour l'email */}
                <div className="form-group">
                    <label>Email</label>
                    <input type="email" name="email" placeholder="Enter your email" value={formValues.email} onChange={handleInputChange}/>
                    {formErrors.email && <span className="error-message">{formErrors.email}</span>}
                </div>

                {/* Champ pour le numéro de mobile */}
                <div className="form-group">
                    <label>Mobile No</label>
                    <input type="tel" name="mobile" placeholder="Enter your mobile number" value={formValues.mobile} onChange={handleInputChange}/>
                    {formErrors.mobile && <span className="error-message">{formErrors.mobile}</span>}
                </div>

                {/* Champ pour le mot de passe */}
                <div className="form-group">
                    <label>Password</label>
                    <input type="password" name="password" placeholder="Enter your password" value={formValues.password} onChange={handleInputChange}/>
                    {formErrors.password && <span className="error-message">{formErrors.password}</span>}
                </div>

                {/* Bouton de soumission */}
                <button type="submit" className="login-btn">Sign Up</button>
            </form>
            
            {/* Lien vers la page de connexion */}
            <p style={{ textAlign: "center" }}>
                Already have an account?{" "}
                <Link to="/login" className="toggle-link" style={{ color: "#007BFF", textDecoration: "underline" }}>Login</Link>
            </p>
        </div>
    );
};

export default SignUp;
