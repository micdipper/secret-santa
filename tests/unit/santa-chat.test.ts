import { describe, expect, it } from "vitest";
import { MAX_CARATTERI, MESSAGGI_AL_GIORNO, chiaveLetto } from "@/components/santa-chat";

describe("Santa Chat: limiti e chiavi nel telefono", () => {
  it("50 caratteri e 5 messaggi al giorno, come da regole di Marzia", () => {
    expect(MAX_CARATTERI).toBe(50);
    expect(MESSAGGI_AL_GIORNO).toBe(5);
  });
  it("la chiave dell'ultimo messaggio letto cambia con la conversazione e con il ruolo", () => {
    expect(chiaveLetto("m1", "babbo")).toBe("santa-chat-letto:m1:babbo");
    expect(chiaveLetto("m1", "pescato")).toBe("santa-chat-letto:m1:pescato");
    expect(chiaveLetto("m2", "babbo")).not.toBe(chiaveLetto("m1", "babbo"));
    expect(chiaveLetto("m1", "babbo")).not.toBe(chiaveLetto("m1", "pescato"));
  });
});
