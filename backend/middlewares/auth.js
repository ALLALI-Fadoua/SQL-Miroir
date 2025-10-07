const auth = (req, res, next) => {
    const authToken = req.headers['authorization'];

    if (authToken) {
        // Normalement, vous devriez vérifier le token ici (par exemple, en utilisant JWT)
        console.log('Authentication successful');
        next(); // Passer le contrôle au middleware suivant
    } else {
        res.status(401).send('Unauthorized');
    }
}

export default auth;