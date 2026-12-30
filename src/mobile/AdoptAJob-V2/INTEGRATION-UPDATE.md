# V2 integration update

Use this project for the current integration work; `../AdoptAJob` is retained as the original version for comparison. See the root `INTEGRATION-REVIEW.md` for changes, setup and unverified items. The older CONTRACT_STATUS.md describes historical limitations and is not a release certification.

V2 adds optional PDF application upload, recruiter CV download, account data export and older chat message loading. The backend must be running with CV uploads enabled. The root Compose configuration enables local CV storage; this is not a production storage solution. Use the Android system file picker to select or save files. Chat pagination uses the backend's `nextCursor`.
