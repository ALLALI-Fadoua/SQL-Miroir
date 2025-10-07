import { Router } from "express";
import user from "../controllers/userController.js";
import db from "../controllers/dbController.js";
import tab from "../controllers/tabController.js";
import att from "../controllers/attController.js";
import val from "../controllers/valController.js";
import pk from "../controllers/pkController.js";
import fk from "../controllers/fkController.js";

export default () => {
    let api = Router();

    api.use('/user', user())

    api.use('/db', db())

    api.use('/tab', tab())

    api.use('/att', att())

    api.use('/val', val())

    api.use('/pk', pk())

    api.use('/fk', fk())

    return api
}