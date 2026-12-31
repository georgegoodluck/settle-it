# Hosting on Vercel

Settle It fits Vercel's free Hobby plan, which is for personal, non-commercial use, and Neon's free
Postgres plan.

1. **Import the repository.** In Vercel, choose **Add New, Project** and pick this repository. Don't
   deploy yet.
2. **Add the database.** In the project's **Storage** tab, create a Neon Postgres database and connect
   it. That sets `DATABASE_URL` (pooled, used by the app) and `DATABASE_URL_UNPOOLED` (direct, used by
   migrations).
3. **Add two secrets** under **Settings, Environment Variables**. Make each one with
   `openssl rand -hex 32`.

   | Name            | What it does                                                                                  |
   | --------------- | --------------------------------------------------------------------------------------------- |
   | `APP_SECRET`    | Signs voter cookies. Changing it makes everyone a new voter                                   |
   | `MODERATOR_KEY` | The password for `/moderate`. Without it that page is off, and reported arguments stay hidden |

4. **Deploy.** The build runs new migrations, adds the house arguments, then builds the app.

Every push to `main` then deploys. For your own domain, add it under **Settings, Domains** and set
`APP_URL` to it.

Preview deployments run migrations too, so give them their own database or turn them off.
