# Free Beta Deployment Guide

This project can be launched for beta testing on a free Hugging Face Space.

## What You Get For Free

- A public URL like `https://your-name-text-integrity-studio.hf.space`
- HTTPS included
- Docker hosting
- Free CPU runtime

The free CPU runtime is slow for model inference. It is okay for beta testing, but a paid GPU is needed for a serious commercial launch.

## Step 1: Create Accounts

Create these free accounts:

- GitHub: https://github.com
- Hugging Face: https://huggingface.co

## Step 2: Upload Project To GitHub

Create a new GitHub repository and upload this project folder.

Important: do not upload raw training CSV files. The `.dockerignore` file already keeps large training files out of Docker builds.

## Step 3: Create Hugging Face Space

1. Open https://huggingface.co/spaces
2. Click `Create new Space`
3. Choose a name, for example `text-integrity-studio`
4. Choose SDK: `Docker`
5. Choose visibility: `Public`
6. Choose hardware: `CPU basic` for free beta
7. Create the Space

## Step 4: Add Files To The Space

Connect the Space to your GitHub repo, or upload the project files manually.

The Space must see this root `Dockerfile`.

## Step 5: Wait For Build

The first build can take a long time because it installs Python AI libraries and downloads the base model.

When the Space is live, open:

```text
https://YOUR-USERNAME-text-integrity-studio.hf.space
```

## Important Commercial Note

A free `hf.space` URL is good for beta testing. For AdSense and trust, buy a real domain later, then connect it to the deployed app.

## Upgrade Path

When users start coming:

1. Move model service to paid GPU hosting.
2. Keep frontend/backend on a stable web host.
3. Buy a domain.
4. Add Search Console and Analytics.
5. Apply for AdSense after the site has traffic and useful public content.
