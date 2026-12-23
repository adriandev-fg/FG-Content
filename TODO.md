# Do zrobienia

Brakujące klucze do sekcji AI. Wpisz je w Vercelu (projekt `fg-content`, Settings, Environment Variables, Production) i zrób redeploy. Samych wartości nie zapisuj w repozytorium.

- [ ] `AI_WEBHOOK_SECRET`: długi losowy ciąg, np. z `openssl rand -hex 32`. Bez niego panel nie przyjmie żadnej rozmowy z VAPI ani n8n.
- [ ] `ELEVENLABS_WEBHOOK_SECRET`: sekret webhooka post-call z ElevenLabs. Tylko dla agentów ElevenLabs.
- [ ] `ELEVENLABS_API_KEY`: klucz API ElevenLabs, potrzebny do odtwarzania nagrań. Tylko dla agentów ElevenLabs.

Po podłączeniu kluczy:

- [ ] Dodać pierwszego prawdziwego agenta w zakładce Agenci i zrobić rozmowę testową.
- [ ] Usunąć przykładowe dane: `npm run seed:ai-demo -- --remove`.
