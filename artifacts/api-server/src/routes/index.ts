import { Router, type IRouter } from "express";
import aiRouter from "./ai";
import healthRouter from "./health";
import leadRouter from "./lead";
import podborRouter from "./podbor";

const router: IRouter = Router();

router.use(healthRouter);
router.use(aiRouter);
router.use(podborRouter);
router.use(leadRouter);

export default router;
