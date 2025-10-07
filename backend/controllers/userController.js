import { Router } from "express";
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from "../config/db.js";
import dotenv from 'dotenv';

dotenv.config(); // Charger les variables d'environnement

const JWT_SECRET = process.env.JWT_SECRET;

export default () => {
    let router = Router();

    // Route pour enregistrer un utilisateur
    router.post('/register', async (req, res) => {
        const { name, email, mobile, password } = req.body;

        if (!name || !email || !mobile || !password) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }

        try {
            const [existingUser] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
            if (existingUser.length > 0) {
                return res.status(400).json({ success: false, message: 'User already exists' });
            }

            const hashedPassword = await bcrypt.hash(password, 10);
            
            const query = 'INSERT INTO users (name, email, mobile, password) VALUES (?, ?, ?, ?)';
            const values = [name, email, mobile, hashedPassword];
            await pool.query(query, values);

            return res.status(201).json({ success: true, message: 'User registered successfully' });
        } catch (error) {
            console.error('Registration error:', error);
            return res.status(500).json({ success: false, message: 'Registration failed. Please try again later.' });
        }
    });

    // Route pour la connexion de l'utilisateur
    router.post('/login', async (req, res) => {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required' });
        }

        try {
            const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
            if (rows.length === 0) {
                return res.status(401).json({ success: false, message: 'User not found' });
            }

            const user = rows[0];
            const passwordMatch = await bcrypt.compare(password, user.password);

            if (!passwordMatch) {
                return res.status(401).json({ success: false, message: 'Incorrect password' });
            }

            const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '1h' });
            return res.status(200).json({ 
                success: true, 
                message: 'Login successful', 
                token, 
                user: { id: user.id, email: user.email, name: user.name } 
            });
        } catch (error) {
            console.error('Login error:', error);
            return res.status(500).json({ success: false, message: 'Login failed. Please try again later.' });
        }
    });

    // Route pour obtenir les détails de l'utilisateur
    router.get('/getUserDetails', async (req, res) => {
        const token = req.headers.authorization?.split(' ')[1];

        if (!token) {
            return res.status(401).json({ success: false, message: 'Token not provided' });
        }

        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            const [rows] = await pool.query('SELECT id, name, email, mobile FROM users WHERE id = ?', [decoded.id]);

            if (rows.length === 0) {
                return res.status(401).json({ success: false, message: 'User not found' });
            }

            return res.status(200).json({ success: true, user: rows[0] });
        } catch (error) {
            console.error('Error fetching user details:', error);
            return res.status(500).json({ success: false, message: 'Failed to retrieve user details' });
        }
    });

    return router;
}