#!/bin/bash

# Kill any existing ngrok processes
pkill ngrok

# Start ngrok in the background
ngrok http 3000 > /dev/null 2>&1 &

# Wait a moment for ngrok to start
sleep 2

# Get the public URL from ngrok
NGROK_URL=$(curl -s http://localhost:4040/api/tunnels | jq -r '.tunnels[0].public_url')

if [ -z "$NGROK_URL" ]; then
    echo "Failed to get ngrok URL"
    exit 1
fi

# Check if UPSTASH_WORKFLOW_URL exists in .env
if ! grep -q "^UPSTASH_WORKFLOW_URL=" .env; then
    echo "UPSTASH_WORKFLOW_URL=${NGROK_URL}" >> .env
    echo "Created UPSTASH_WORKFLOW_URL with value: ${NGROK_URL}"
else
    # Update existing UPSTASH_WORKFLOW_URL
    if [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS version
        sed -i '' "s|^UPSTASH_WORKFLOW_URL=.*|UPSTASH_WORKFLOW_URL=${NGROK_URL}|" .env
    else
        # Linux version
        sed -i "s|^UPSTASH_WORKFLOW_URL=.*|UPSTASH_WORKFLOW_URL=${NGROK_URL}|" .env
    fi
    echo "Updated UPSTASH_WORKFLOW_URL to: ${NGROK_URL}"
fi 