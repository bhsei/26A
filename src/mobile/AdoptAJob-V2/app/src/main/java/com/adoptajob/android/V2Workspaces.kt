package com.adoptajob.android

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.adoptajob.android.data.*
import kotlinx.coroutines.launch

data class CompanyInput(val name: String, val sector: String)
data class CompanyJoin(val invitationCode: String)
data class CompanyInfo(val id: String, val name: String, val sector: String)
data class CompanyResult(val company: CompanyInfo)
data class Invitation(val code: String)
data class InvitationResult(val invitation: Invitation)
data class CardEdit(val title: String, val description: String, val location: String, val contractType: String, val tags: List<String>)
data class ChatMessage(val id: String, val senderId: String?, val body: String, val createdAt: String)
data class ChatPage(val messages: List<ChatMessage>, val nextCursor: String?)
data class MessageInput(val message: String)
data class ReportInput(val targetType: String, val targetId: String, val reason: String)
data class NotificationItem(val cardId: String, val cardTitle: String, val newLikes: Int)
data class NotificationPage(val notifications: List<NotificationItem>, val unreadCount: Int)

@Composable
private fun Field(label: String, value: String, change: (String) -> Unit) {
    OutlinedTextField(value, change, Modifier.fillMaxWidth(), label = { Text(label) })
}

@Composable
private fun Heading(label: String) { Text(label, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold) }

@Composable
fun RecruiterWorkspace(api: ApiClient, token: String) {
    val scope = rememberCoroutineScope()
    var page by remember { mutableStateOf("Workspace") }
    var status by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var company by remember { mutableStateOf<CompanyInfo?>(null) }
    var name by remember { mutableStateOf("") }
    var sector by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var cards by remember { mutableStateOf<List<JobCard>>(emptyList()) }
    var interested by remember { mutableStateOf<List<InterestedSwipe>>(emptyList()) }
    var notices by remember { mutableStateOf<List<NotificationItem>>(emptyList()) }
    var editing by remember { mutableStateOf<String?>(null) }
    var title by remember { mutableStateOf("") }; var description by remember { mutableStateOf("") }
    var location by remember { mutableStateOf("") }; var contract by remember { mutableStateOf("Full-time") }
    var tags by remember { mutableStateOf("") }
    suspend fun refresh() {
        try {
            cards = api.get<JobCardsResponse>("recruiter/cards", token).cards
            interested = api.get<InterestedResponse>("recruiter/interested", token).swipes
            status = "Workspace loaded."
        } catch (e: ApiException) {
            status = if (e.status == 403 || e.status == 409) "Create or join a company to access the workspace." else e.message
        } catch (e: Exception) { status = e.message ?: "Unable to load workspace." }
    }
    fun run(action: suspend () -> Unit) {
        if (busy) return
        busy = true
        scope.launch { try { action() } catch (e: Exception) { status = e.message ?: "Request failed." } finally { busy = false } }
    }
    LaunchedEffect(token) { refresh() }
    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        item { Heading("Recruiter workspace") }
        item { Text(status) }
        item { Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            listOf("Workspace", "Company", "Alerts").forEach { p -> FilterChip(page == p, { page = p }, label = { Text(p) }) }
        } }
        if (page == "Company") {
            item { Heading("Company membership") }
            item { Field("Company name", name) { name = it } }
            item { Field("Company sector", sector) { sector = it } }
            item { Button(enabled = !busy && name.isNotBlank() && sector.isNotBlank(), onClick = { run {
                company = api.post<CompanyResult>("recruiter/company", CompanyInput(name.trim(), sector.trim()), token).company
                status = "Company created."; refresh(); page = "Workspace"
            } }) { Text("Create company") } }
            item { Field("Invitation code", code) { code = it } }
            item { Button(enabled = !busy && code.isNotBlank(), onClick = { run {
                company = api.post<CompanyResult>("recruiter/company/join", CompanyJoin(code.trim()), token).company
                refresh(); page = "Workspace"
            } }) { Text("Join company") } }
            item { Button(enabled = !busy, onClick = { run {
                code = api.post<InvitationResult>("recruiter/company/invitations", emptyMap<String, String>(), token).invitation.code
                status = "Invitation code: $code"
            } }) { Text("Create invitation") } }
            company?.let { item { Text("Company: ${it.name} (${it.sector})") } }
        } else if (page == "Alerts") {
            item { Button(enabled = !busy, onClick = { run {
                val result = api.get<NotificationPage>("recruiter/notifications", token)
                notices = result.notifications; status = "New likes: ${result.unreadCount}"
            } }) { Text("Check notifications") } }
            items(notices) { Text("${it.cardTitle}: ${it.newLikes} new likes") }
        } else {
            item { Heading(if (editing == null) "Create job card" else "Edit job card") }
            item { Field("Job title", title) { title = it } }
            item { Field("Description", description) { description = it } }
            item { Field("Location", location) { location = it } }
            item { Field("Contract type (Full-time, Part-time, Internship, Temporary, Freelance)", contract) { contract = it } }
            item { Field("Skills (comma-separated)", tags) { tags = it } }
            item { Button(enabled = !busy && listOf(title, description, location, contract, tags).all { it.isNotBlank() }, onClick = { run {
                val values = tags.split(',').map { it.trim() }.filter { it.isNotEmpty() }.distinct()
                val id = editing
                if (id == null) api.post<JobCardResponse>("recruiter/cards", JobCardInput("JOB", "", "", title.trim(), description.trim(), location.trim(), contract.trim(), values), token)
                else api.patch<JobCardResponse>("recruiter/cards/$id", CardEdit(title.trim(), description.trim(), location.trim(), contract.trim(), values), token)
                editing = null; title = ""; description = ""; location = ""; tags = ""; refresh()
            } }) { Text(if (editing == null) "Publish job card" else "Save changes") } }
            if (editing != null) item { TextButton(onClick = { editing = null; title = ""; description = ""; location = ""; tags = "" }) { Text("Cancel edit") } }
            item { Heading("Your cards") }
            items(cards, key = { it.id }) { card ->
                Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(12.dp)) {
                    Text(card.title, fontWeight = FontWeight.Bold); Text(card.description); Text("${card.location} · ${card.contractType}")
                    Text("Status: ${card.status ?: "unknown"}")
                    Row { TextButton(onClick = { editing = card.id; title = card.title; description = card.description; location = card.location; contract = card.contractType; tags = card.tags.joinToString(", ") }) { Text("Edit") }
                        TextButton(enabled = !busy, onClick = { run { api.post<Unit>("recruiter/cards/${card.id}/" + if (card.status == "PUBLISHED") "unpublish" else "publish", emptyMap<String, String>(), token); refresh() } }) { Text(if (card.status == "PUBLISHED") "Unpublish" else "Publish") }
                    }
                    var confirm by remember { mutableStateOf(false) }
                    TextButton(onClick = { confirm = true }) { Text("Delete") }
                    if (confirm) AlertDialog(onDismissRequest = { confirm = false }, title = { Text("Delete this card?") }, confirmButton = { TextButton(onClick = { confirm = false; run { api.delete<Unit>("recruiter/cards/${card.id}", token); refresh() } }) { Text("Delete") } }, dismissButton = { TextButton(onClick = { confirm = false }) { Text("Cancel") } })
                } }
            }
            item { Heading("Interested candidates") }
            items(interested, key = { it.id }) { swipe ->
                Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(12.dp)) {
                    Text(swipe.candidateDisplayName); Text(swipe.candidateSkills.joinToString(", "))
                    Row { listOf("ACCEPT", "DECLINE").forEach { decision -> TextButton(enabled = !busy, onClick = { run {
                        api.post<Unit>("recruiter/interested/${swipe.id}/decision", DecisionRequest(decision), token); refresh()
                    } }) { Text(decision) } } }
                } }
            }
            item { TextButton(enabled = !busy, onClick = { run { refresh() } }) { Text("Refresh workspace") } }
        }
    }
}

data class MatchDetails(val id: String, val cardId: String, val cardTitle: String?, val companyName: String?, val candidateDisplayName: String?, val recruiterDisplayName: String?, val status: String, val lastMessage: String?)
data class MatchPage(val matches: List<MatchDetails>)
data class ApplicationInput(val message: String)
data class ApplicationDetails(val id: String, val message: String, val cvAvailable: Boolean)
data class ApplicationPage(val application: ApplicationDetails)

@Composable
fun MatchWorkspace(api: ApiClient, token: String, role: String) {
    val scope = rememberCoroutineScope()
    var matches by remember { mutableStateOf<List<MatchDetails>>(emptyList()) }
    var selected by remember { mutableStateOf<MatchDetails?>(null) }
    var messages by remember { mutableStateOf<List<ChatMessage>>(emptyList()) }
    var text by remember { mutableStateOf("") }; var application by remember { mutableStateOf("") }
    var reason by remember { mutableStateOf("") }; var reportId by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }
    var confirmEnd by remember { mutableStateOf(false) }
    suspend fun refresh() { matches = api.get<MatchPage>("matches", token).matches; status = if (matches.isEmpty()) "No matches yet." else "" }
    suspend fun chat(id: String) { messages = api.get<ChatPage>("matches/$id/messages", token).messages }
    fun run(action: suspend () -> Unit) {
        if (busy) return
        busy = true; scope.launch { try { action() } catch (e: Exception) { status = e.message ?: "Request failed." } finally { busy = false } }
    }
    LaunchedEffect(token) { run { refresh() } }
    val current = selected
    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        item { Heading(if (current == null) "Matches" else "Match details") }
        item { Text(status) }
        if (current == null) {
            item { TextButton(enabled = !busy, onClick = { run { refresh() } }) { Text("Refresh") } }
            items(matches, key = { it.id }) { m ->
                Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(12.dp)) {
                    Text(m.cardTitle ?: "Position", fontWeight = FontWeight.Bold); Text(m.companyName ?: "")
                    Text(m.candidateDisplayName ?: m.recruiterDisplayName ?: ""); Text(m.status)
                    m.lastMessage?.let { Text(it) }
                    Button(enabled = !busy, onClick = { selected = m; messages = emptyList(); text = ""; application = ""; reason = ""; reportId = ""; run { chat(m.id); status = "" } }) { Text("Open match") }
                } }
            }
        } else {
            item { TextButton(onClick = { selected = null; status = "" }) { Text("Back to matches") } }
            item { Text(current.cardTitle ?: "Position"); Text(current.status) }
            item { Heading("Messages") }
            item { TextButton(enabled = !busy, onClick = { run { chat(current.id); status = "" } }) { Text("Refresh messages") } }
            items(messages, key = { it.id }) { msg ->
                Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(10.dp)) {
                    Text(msg.body); Text(msg.createdAt, style = MaterialTheme.typography.bodySmall)
                    Field("Report reason", if (reportId == msg.id) reason else "") { reportId = msg.id; reason = it }
                    TextButton(enabled = !busy && reportId == msg.id && reason.isNotBlank(), onClick = { run {
                        api.post<Unit>("reports", ReportInput("MESSAGE", msg.id, reason.trim()), token); reason = ""; reportId = ""; status = "Report submitted."
                    } }) { Text("Report message") }
                } }
            }
            item { Field("Message", text) { text = it } }
            item { Button(enabled = !busy && text.isNotBlank() && text.length <= 1000 && current.status == "MATCHED", onClick = { run {
                api.post<Unit>("matches/${current.id}/messages", MessageInput(text.trim()), token); text = ""; chat(current.id); status = ""
            } }) { Text("Send message") } }
            if (role == "candidate") {
                item { Heading("Job application") }
                item { Field("Application message", application) { application = it } }
                item { Button(enabled = !busy && application.isNotBlank() && application.length <= 2000 && current.status == "MATCHED", onClick = { run {
                    api.post<ApplicationPage>("matches/${current.id}/application", ApplicationInput(application.trim()), token); status = "Application submitted."; application = ""
                } }) { Text("Apply (without CV)") } }
            } else {
                item { Button(enabled = !busy, onClick = { run {
                    val a = api.get<ApplicationPage>("matches/${current.id}/application", token).application
                    status = "Application: ${a.message} (CV available: ${a.cvAvailable})"
                } }) { Text("View application") } }
            }
            item { Heading("Report card") }
            item { Field("Reason", reason) { reason = it } }
            item { TextButton(enabled = !busy && reason.isNotBlank(), onClick = { run {
                api.post<Unit>("reports", ReportInput("CARD", current.cardId, reason.trim()), token); reason = ""; status = "Report submitted."
            } }) { Text("Submit report") } }
            item { TextButton(onClick = { confirmEnd = true }) { Text("End match") } }
            if (confirmEnd) item { AlertDialog(onDismissRequest = { confirmEnd = false }, title = { Text("End this match?") }, text = { Text("This cannot be undone.") }, confirmButton = { TextButton(onClick = { confirmEnd = false; run {
                api.postEmpty<Unit>("matches/${current.id}/unmatch", token); selected = null; refresh()
            } }) { Text("End match") } }, dismissButton = { TextButton(onClick = { confirmEnd = false }) { Text("Cancel") } }) }
        }
    }
}

@Composable
fun AccountWorkspace(api: ApiClient, token: String, onDeleted: () -> Unit) {
    val scope = rememberCoroutineScope()
    var confirm by remember { mutableStateOf(false) }; var busy by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Heading("Account")
        Text("Deleting your account is permanent.")
        Text(status)
        Button(enabled = !busy, onClick = { confirm = true }) { Text("Delete account") }
        if (confirm) AlertDialog(onDismissRequest = { confirm = false }, title = { Text("Delete account?") }, text = { Text("This action cannot be undone.") }, confirmButton = {
            TextButton(onClick = { confirm = false; busy = true; scope.launch {
                try { api.delete<Unit>("account", token); onDeleted() }
                catch (e: Exception) { status = e.message ?: "Deletion failed. Check account status before retrying." }
                finally { busy = false }
            } }) { Text("Delete") }
        }, dismissButton = { TextButton(onClick = { confirm = false }) { Text("Cancel") } })
    }
}
