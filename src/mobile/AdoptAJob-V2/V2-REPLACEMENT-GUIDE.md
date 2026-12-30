# AdoptAJob Android V2 — replacement
1. Keep Docker running in the original 26A-main repository. Back up the existing src/mobile/AdoptAJob-V2 folder outside the repository.
2. Extract this ZIP. Copy the entire AdoptAJob-V2 folder into 26A-main/src/mobile/ (replace the old V2 folder, not AdoptAJob). Do not replace src/backend or docker-compose.yml.
3. Open 26A-main/src/mobile/AdoptAJob-V2 in Android Studio (Open, not New Project). Sync Gradle, use JDK 17 and install Android SDK 35 if prompted.
4. Start the Android emulator and run app. Debug API default is http://10.0.2.2:3000/ (Windows host port 3000). If overridden by API_BASE_URL, check the override.
5. Sign in as candidate or recruiter. Candidate Feed shows published, not-yet-swiped cards. Recruiter Company tab allows creating/joining a company; Workspace allows creating a job card. A candidate cannot see their own already-swiped cards again. An empty database or no eligible cards produces the empty state; the app does not invent job data.
6. Test both roles, refresh the candidate feed after a recruiter publishes, and check matches and messaging. Use separate accounts. If the feed is still empty, check backend logs and database published cards; a healthy /health response alone does not prove cards exist.
This is a source update, not a compiled or device-tested release. No screenshots were present in the uploaded repository. Backend and Docker files are unchanged.
