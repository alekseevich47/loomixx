import { Router, type IRouter } from "express";
import aiRouter from "./ai";
import healthRouter from "./health";
import leadRouter from "./lead";

const router: IRouter = Router();

router.use(healthRouter);
router.use(aiRouter);
router.use(leadRouter);

export default router;
