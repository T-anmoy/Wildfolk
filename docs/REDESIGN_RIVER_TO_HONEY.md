# Redesign: "The river turns to honey"

Branch `redesign-river-to-honey`, built on `main` at 2510380. New files start with `wfx`.

## How it fits together
- `assets/wfx.css` design layer (tokens, all new sections, header, cart, product).
- `assets/wfx.js` page conductor: scroll scenes, entrances, live Sundarbans light, honey thread.
- `assets/wfx-gl.js`, `wfx-delta.js`, `wfx-jar.js` WebGL2, no libraries. Each falls back to a still picture.
- `assets/wfx-delta-*.webp` aerial photo, river map (R water, G distance downstream, B distance from bank) and flow map. The three belong together: change the photo and the maps must be rebuilt.

## Adding later products (rice, dal, oil, jaggery, mahua)
1. Create the product in Shopify with its own photos. Leave the theme template on **Default product**.
2. Put it in a collection. Any page can show that collection with the **Product shelf** section. Empty shelves stay hidden from customers.
3. The honey comparison and origin blocks on the collection template only show on the `honey` collection.
4. A new honey: use the `tended-harvest` or `wildcrafted` template, or set product metafield `wildfolk.honey_tone` to `light` or `dark`.

## When real jar photos arrive
Upload them to the products, then turn off *Theme settings > Wildfolk brand > Use the 3D jar for honey* and turn on *Also show the product photos below the jar* in the product template.

## Content rules
Say "women's groups". Never invent claims, reviews or certifications.

## Where the honey jar replaces the product photo

While Theme settings → Wildfolk brand → "Use the 3D jar for honey" is on, honey products show the jar in:
collection cards, search results, live search, related products, cart, cart drawer, cart notice,
and the link preview on WhatsApp, Facebook and X (`assets/wfx-share-light.jpg`, `wfx-share-dark.jpg`).
Google's product data still uses the photo uploaded in Shopify admin, so that photo must be a real jar.
