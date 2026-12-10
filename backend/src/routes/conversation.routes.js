import { Router } from "express";

export function createConversationRouter({ conversationController, authenticate }) {
  const router = Router();

  router.use(authenticate);

  router.get("/", conversationController.list);
  router.post("/", conversationController.create);
  router.get("/:id", conversationController.detail);
  router.get("/:id/messages", conversationController.listMessages);
  router.post("/:id/messages", conversationController.sendMessage);
  router.post("/:id/read", conversationController.markRead);
  router.patch("/:id/cooperation", conversationController.updateCooperation);

  return router;
}

export default createConversationRouter;
