# AdoptAJob V2 — Final Pitch Video Demonstration Script

**Document ID:** 26A-DEMO-SCRIPT-V2
**Date:** 22 December 2026
**Target Event:** University Final Pitch Presentation (Monday)
**Repository Path:** `C:\Users\peter\OneDrive\Desktop\26A-main`

---

## 1. Setup & Preparation Checklist

Before recording the demonstration video, perform the following steps:

1. **Start Docker Infrastructure**:
   ```powershell
   cd C:\Users\peter\OneDrive\Desktop\26A-main
   docker compose up -d
   ```
2. **Verify Container Health**:
   ```powershell
   docker compose ps
   ```
   Ensure all 5 containers (`postgres`, `neo4j`, `matching`, `graph-sync`, `backend`) report status **Healthy** or **Up**.

3. **Launch Android Emulator**:
   - Open `src/mobile/AdoptAJob-V2` in Android Studio.
   - Run `app` on `emulator-5554` (API level 35).

---

## 2. Step-by-Step Video Recording Script

### Scene 1: Recruiter Registration & Company Creation (0:00 - 0:45)
- **Visual**: Show Android app launching into the redesigned **AdoptAJob** Welcome Back screen. Tap **New to AdoptAJob? Create account**.
- **Action**:
  - Enter Email: `recruiter.pitch@example.org`
  - Enter Password: `password123`
  - Enter Full Name: `Sarah Jenkins`
  - Select Account Type: **Recruiter**
  - Enter Company Name: `Apex Innovations`
  - Enter Company Sector: `Software & AI`
  - Check Age Confirmation (18+) & Privacy Policy.
  - Tap **Create Account**.
- **Narration**: *"Welcome to AdoptAJob. We start in the Recruiter Space. Sarah registers as a recruiter for Apex Innovations, agreeing to data privacy notices."*

### Scene 2: Creating & Publishing a Job Card with Employment Dropdown (0:45 - 1:30)
- **Visual**: Navigate to Recruiter Workspace $\rightarrow$ Tap **Create New Job Card**.
- **Action**:
  - Enter Job Title: `Lead Kotlin Engineer`
  - Enter Description: `Building high-performance Android job-matching interfaces with Jetpack Compose.`
  - Enter Location: `Berlin, Germany (Hybrid)`
  - Select **Employment Type**: Tap the **Material 3 Dropdown** and select **Full-time**.
  - Enter Required Skills: `Kotlin, Compose, Coroutines, Architecture`
  - Tap **Publish Job Card**.
- **Narration**: *"In the recruiter dashboard, Sarah creates a new job posting. Notice the Material 3 employment type dropdown menu allowing seamless selection of Full-time, Freelance, or Internship contracts. Tapping Publish saves the card to PostgreSQL and synchronizes graph nodes to Neo4j."*

### Scene 3: Candidate Registration, Profile & Master CV Upload (1:30 - 2:30)
- **Visual**: Tap **Sign Out** $\rightarrow$ Confirm dialog $\rightarrow$ Tap **Create Account**.
- **Action**:
  - Register as Candidate: `candidate.pitch@example.org` / `password123` / `Alex Morgan`
  - Tap **Profile** tab $\rightarrow$ Enter desired roles: `Lead Kotlin Engineer`
  - Select Education Level: **Master**
  - Select Employment Preference: **Full-time**
  - Under **CV Management**, tap **Attach Master PDF CV** $\rightarrow$ Select `Alex_Morgan_Resume.pdf` ($245\text{ KB}$) $\rightarrow$ Tap **Save Profile Changes**.
- **Narration**: *"Now we switch to Alex, a job seeker. Alex sets his background preferences and attaches his master PDF CV using Android's native file picker, which validates document headers and size limits."*

### Scene 4: Candidate Feed Discovery & AI/Graph Match Score (2:30 - 3:15)
- **Visual**: Tap **Feed** tab.
- **Action**:
  - The card `"Lead Kotlin Engineer"` at `"Apex Innovations"` appears in the swipe feed.
  - Highlight the **Company Badge**, **Location Pill**, **Full-time Pill**, **Skill Chips**, and **Match Score %**.
  - Tap **Like** (Emerald button).
- **Narration**: *"Alex opens his Opportunity Feed. The Python matching service runs Sentence Transformer vector embeddings and queries Neo4j co-likes to compute a personalized match score. Alex swipes Right (Like) on the Lead Kotlin Engineer position."*

### Scene 5: Recruiter Review & Match Acceptance (3:15 - 4:00)
- **Visual**: Sign out $\rightarrow$ Log in as `recruiter.pitch@example.org`.
- **Action**:
  - Open Recruiter Dashboard $\rightarrow$ Look under **Interested Candidates**.
  - Alex Morgan appears with his skill badges.
  - Tap **Accept Candidate**.
- **Narration**: *"Back in the Recruiter Space, Sarah sees Alex under Interested Candidates. She reviews his profile and taps Accept. PostgreSQL records the decision and establishes a formal match."*

### Scene 6: In-App Chat, Application & PDF CV Download (4:00 - 5:00)
- **Visual**: Tap **Matches** tab $\rightarrow$ Open Conversation with Alex Morgan.
- **Action**:
  - Switch to Candidate account $\rightarrow$ Open Match $\rightarrow$ Type message: *"Hi Sarah, I am excited about the Lead Kotlin Engineer role!"* $\rightarrow$ Submit Job Application with attached PDF CV.
  - Switch to Recruiter account $\rightarrow$ Open Match $\rightarrow$ Read message $\rightarrow$ Tap **Download Candidate CV PDF** $\rightarrow$ Save file.
- **Narration**: *"Both parties can now chat in real time. Alex submits his application with his attached PDF CV. Sarah receives the application and downloads Alex's PDF CV directly from the workspace."*

### Scene 7: GDPR JSON Data Export, Clean Logout & Account Deletion (5:00 - 5:30)
- **Visual**: Tap **Account** tab $\rightarrow$ Tap **Export Account Data JSON** $\rightarrow$ Tap **Delete Account Permanently**.
- **Narration**: *"Finally, AdoptAJob enforces strict GDPR compliance. Users can export their entire data profile as JSON or execute permanent account deletion, which cleans up database records and session tokens."*

---

## 3. Recovery & Troubleshooting Steps

- **If Candidate Feed is empty**: Tap **Refresh** in the feed header, or verify that the Recruiter published the card with status `PUBLISHED`.
- **If Emulator loses backend connection**: Confirm Docker services are running (`docker compose ps`) and emulator targets `http://10.0.2.2:3000/`.
