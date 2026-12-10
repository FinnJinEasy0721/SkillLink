import { Router } from "express";

export function createConversationRouter({ conversationController, authenticate, requireCapability }) {
  const router = Router();
  const cap =
    typeof requireCapability === "function"
      ? requireCapability
      : () => (_req, _res, next) => next();

  router.use(authenticate);

  router.get("/", conversationController.list);
  router.post("/", cap("SPEAK"), conversationController.create);
  router.get("/:id", conversationController.detail);
  router.get("/:id/messages", conversationController.listMessages);
  router.post("/:id/messages", cap("SPEAK"), conversationController.sendMessage);
  router.post("/:id/read", conversationController.markRead);
  router.patch("/:id/cooperation", cap("COOPERATE"), conversationController.updateCooperation);

  return router;
}

export default createConversationRouter;
