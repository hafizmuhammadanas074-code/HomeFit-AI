# Optional room-image previews

HomeFit's room-photo previews are separate from its styling suggestions and photo observations. They require a signed-in customer, their own room photo, and explicit permission for the app to send that photo and the optional styling direction to OpenAI. HomeFit does not save generated previews to the workspace; they can be downloaded before leaving the room. They are illustrations, not renovation specifications. Ask users to avoid photos with people, documents or other identifying details.

## Enable

1. Apply `supabase/migrations/20261222013912_homefit_room_preview_budget.sql` to the intended HomeFit database **after** the base schema. It adds counters, not photo records.
2. In Vercel’s server environment for the intended deployment, set `OPENAI_IMAGE_API_KEY` to a dedicated restricted provider key. Do not add it to the repository or use a `NEXT_PUBLIC_` variable. The default image-edit model is `gpt-image-2.6-flare`; to use `gpt-image-2` instead, set `OPENAI_IMAGE_MODEL` to that exact name.
3. Confirm the provider organisation can use the model and review its [pricing](https://developers.openai.com/api/docs/pricing) and [data controls](https://developers.openai.com/api/docs/guides/your-data). Set `HOMEFIT_IMAGE_PREVIEWS=1` only when ready to allow billable calls, then redeploy.
4. Use a real test customer and a synthetic or non-sensitive room photo for the first live smoke test. Demo profiles cannot send images to the provider.

The application reserves at most two attempts per customer and 20 total per UTC day across instances. Provider errors still consume a reservation because a request may have incurred costs; the app never automatically retries. It fails closed if it cannot reserve an attempt. Remove `HOMEFIT_IMAGE_PREVIEWS` or set it to `0` and redeploy to disable the integration.

References: [OpenAI image edits](https://developers.openai.com/api/docs/guides/image-generation), [Supabase private Storage access](https://supabase.com/docs/guides/storage/buckets/fundamentals).

### Workers Free: generate and edit with one credential
Use a Cloudflare **Workers Free** account and create its Workers AI API token following the
[Workers AI REST setup](https://developers.cloudflare.com/workers-ai/get-started/rest-api/).
Save the scoped token in `CLOUDFLARE_WORKERS_AI_TOKEN` (sensitive) and the account ID in
`CLOUDFLARE_ACCOUNT_ID`, server-side only. Set `HOMEFIT_FREE_IMAGE_TRIAL=1` and redeploy.
The public page generates a sample from a fixed description; signed-in customers can use
FLUX.2 Klein to edit a selected private room photo after confirming consent. No demo or other
customer’s photo can be sent by the editor. Cloudflare Free stops at its shared daily limit;
do not set up Workers Paid for a no-charge demo. This setup does not require OpenAI.
