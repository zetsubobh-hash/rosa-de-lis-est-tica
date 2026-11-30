# Admin previews

- Reuse the actual Admin page under AdminPreviewProvider for visual previews; never sign in as the recipient or mint their credentials.
- Preview mode blocks writes through the Supabase fetch guard and makes page controls inert; sidebar navigation remains local so the master's tab, session, and notice acknowledgments are preserved.