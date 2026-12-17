# Local development

Use integration/zestflow2-backend, based on e0f1aa2. From its backend directory in PowerShell run

    $env:OFFLINE_DEMO_MODE='true'
    $env:CHECKOUT_DB='data/phase17c.db'
    $env:DEVELOPMENT_ORIGINS='http://localhost:8081,http://127.0.0.1:8081'
    python local_checkout.py

This runs one engine on loopback. Port 8173 is customer-only. Port 8174 is trusted local engineering access. Never tunnel or publish the engineering port. The fixture route mode avoids external API charges. Do not run multiple workers.

In ZestFlow-Mobile set EXPO_PUBLIC_ZESTFLOW_BACKEND_URL to http://localhost:8173 in the shell before npx expo start --web --localhost --port 8081. For the original frontend set VITE_API_BASE_URL=http://localhost:8174 and VITE_WS_URL=ws://localhost:8174/ws/simulation before npm run dev. Use localhost consistently for browser cookie scope. The historical Render option https://zestflow-backend-cz6m.onrender.com is for legacy reads only. The mobile customer repository blocks creation against it.
