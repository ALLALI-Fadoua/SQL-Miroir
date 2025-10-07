// app.js
import express from 'express';
import { checkConnection } from './config/db.js';
import api from './routes/apiRoutes.js'
import cors from 'cors'

const app = express();
app.use(cors());


app.use(express.json()); // Middleware to parse JSON bodies

app.use('/api', api());

app.listen(3000, async() => {
  console.log('Server running on port 3000');
  try {
    await checkConnection();
  } catch (error) {
    console.log("Failed to initialize the database",error);
  }
});
