import React, { Suspense, lazy } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import { ToastContainer } from 'react-toastify'; // Importez ToastContainer ici une seule fois
import 'react-toastify/dist/ReactToastify.css'; // Importez le CSS de react-toastify

import Header from "./components/Header";
import Signup from "./Pages/Signup";
import SQL from "./Pages/SQL";
import DB from "./Pages/DB";
import TAB from "./Pages/Tab";
import ATT from "./Pages/Att";
import Val from "./Pages/Val";
import FK from "./Pages/FK";
import PK from "./Pages/PK";

const Login = lazy(() => import("./Pages/Login"));
const Home = lazy(() => import("./Pages/Home"));
const NotFound = lazy(() => import("./Pages/NotFound"));

// Composant principal gérant la logique de la sidebar
const MainApp = () => {
  const location = useLocation(); // Récupère l'URL actuelle

  // Liste des routes où la sidebar est masquée
  const hideSidebarRoutes = ["/login", "/"];
  const isSidebarHidden = hideSidebarRoutes.includes(location.pathname);

  return (
    <div className="App">
      {/* Affiche Header uniquement si la route actuelle n'est pas dans hideSidebarRoutes */}
      {!isSidebarHidden && <Header />}
      <Suspense fallback={<div>Loading...</div>}>
        <Routes>
          <Route path="/" element={<Signup />} />
          <Route path="/login" element={<Login />} />
          <Route path="/home" element={<Home />} />
          <Route path="/notFound" element={<NotFound />} />
          <Route path="/sql" element={<SQL />} />
          <Route path="/db" element={<DB />} />
          <Route path="/tab" element={<TAB />} />
          <Route path="/att" element={<ATT />} />
          <Route path="/val" element={<Val />} />
          <Route path="/fk" element={<FK />} />
          <Route path="/pk" element={<PK />} />
        </Routes>
      </Suspense>
      <ToastContainer position="top-center" autoClose={1000} hideProgressBar={true} closeOnClick theme="colored" />
    </div>
  );
};

// Composant principal de l'application
const App = () => {
  return (
    <Router>
      <MainApp />
    </Router>
  );
};

export default App;