# MediGuide AI (HealthTech)

A mobile-friendly assistant that helps small clinics spot which patients need attention first.

- **Innovation:** vitals screening, alerts and a command-style assistant (typed or spoken) share one set of records.
- **Mobile relevance:** bottom navigation, large inputs, voice input where the browser supports it.
- **Feasibility:** plain HTML, CSS and JavaScript; runs today in a browser.
- **Real-world impact:** intended to help busy staff see urgent readings sooner. Not yet tested with users.

AI assistant (assistant.html): a Claude-style chat with history, photo/PDF/TXT/CSV upload, voice input, tables and
charts built from every page's data, a 3D model viewer, general questions answered from Wikipedia, and an optional
Claude API key (Settings) for full AI answers and reading photos. Without a key it needs no account and no server.

Limits: clinic questions are rule-based (not a trained AI model), data stays in one browser, demo screening rules that a clinician
would need to validate, no login. Use demo data only. Next step: secure backend and MongoDB.

Run: open this folder in VS Code, right-click index.html > Open with Live Server.
