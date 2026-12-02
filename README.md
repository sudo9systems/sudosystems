# Sudo Systems — Website & Lead CRM Directory Structure

## Directory Tree
```text
sudo-systems-website/
├── index.html               # Semantic HTML markup with SVG $_ favicon (Public Landing + #/admin CRM Console)
├── css/
│   └── styles.css           # Custom design tokens, frosted glass surfaces, animations & responsive rules
├── js/
│   ├── fallback.js          # Early image error SVG fallback handler (loaded in <head>)
│   ├── config.js            # Supabase config, Sudo Systems business info, service catalog & helpers
│   ├── leads.js             # LocalStorage & Supabase cloud sync, lead scoring & phone validation
│   ├── ai-assistant.js      # Interactive diagnostic chat flow, Q&A & automatic lead capture
│   ├── admin-crm.js         # #/admin authentication, KPI cards, filters, CSV export & detail modals
│   └── main.js              # Service details modal, support booking form, typewriter & live IST clock
├── assets/
│   └── images/              # Folder for local images (sudo_image.jpg, sudo-hub-3d.jpg, image_9f0794c6.jpg)
└── README.md                # Project structure & Supabase configuration notes
```

## Setup Notes
1. **Local Images**: Place `sudo_image.jpg`, `sudo-hub-3d.jpg`, and `image_9f0794c6.jpg` inside `assets/images/` (automatic remote fallback images are already configured).
2. **Supabase Integration (Optional)**: Edit `SUPABASE_CONFIG` in `js/config.js` with your Project URL and Anon Key.
3. **Admin Console**: Open `index.html#/admin` (default local username: `admin`).
