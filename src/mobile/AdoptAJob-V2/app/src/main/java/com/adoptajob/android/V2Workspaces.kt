package com.adoptajob.android

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.adoptajob.android.data.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

// Commercial Design System Palette
private val NavyDark = Color(0xFF0F172A)
private val BlueAccent = Color(0xFF2563EB)
private val PurpleAccent = Color(0xFF7C3AED)
private val TealAccent = Color(0xFF0D9488)
private val SurfaceBg = Color(0xFFF8FAFC)
private val EmeraldSuccess = Color(0xFF10B981)
private val RoseDestructive = Color(0xFFEF4444)

data class CompanyInput(val name: String, val sector: String)
data class CompanyJoin(val invitationCode: String)
data class CompanyInfo(val id: String, val name: String, val sector: String)
data class CompanyResult(val company: CompanyInfo?)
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
    OutlinedTextField(
        value = value,
        onValueChange = change,
        modifier = Modifier.fillMaxWidth(),
        label = { Text(label) },
        shape = RoundedCornerShape(12.dp)
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun WorkspaceDropdownSelector(
    label: String,
    selected: String,
    options: List<String>,
    onSelect: (String) -> Unit
) {
    var expanded by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(
        expanded = expanded,
        onExpandedChange = { expanded = !expanded },
        modifier = Modifier.fillMaxWidth()
    ) {
        OutlinedTextField(
            value = selected,
            onValueChange = {},
            readOnly = true,
            label = { Text(label) },
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = expanded) },
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.menuAnchor().fillMaxWidth()
        )
        ExposedDropdownMenu(
            expanded = expanded,
            onDismissRequest = { expanded = false }
        ) {
            options.forEach { option ->
                DropdownMenuItem(
                    text = { Text(option) },
                    onClick = {
                        onSelect(option)
                        expanded = false
                    }
                )
            }
        }
    }
}

@Composable
private fun Heading(label: String) {
    Text(label, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = NavyDark)
}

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
    var showEditor by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<String?>(null) }
    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var location by remember { mutableStateOf("") }
    var contract by remember { mutableStateOf("Full-time") }
    var tags by remember { mutableStateOf("") }

    val contractOptions = listOf("Full-time", "Part-time", "Internship", "Temporary", "Freelance")

    fun normalizeContractType(value: String): String = when (value.trim().uppercase()) {
        "FULL_TIME", "FULL-TIME" -> "Full-time"
        "PART_TIME", "PART-TIME" -> "Part-time"
        "INTERNSHIP" -> "Internship"
        "TEMPORARY" -> "Temporary"
        "FREELANCE" -> "Freelance"
        else -> value.ifBlank { "Full-time" }
    }

    fun resetEditor() {
        editing = null
        title = ""
        description = ""
        location = ""
        contract = "Full-time"
        tags = ""
    }

    suspend fun refresh(clearStatus: Boolean = true) {
        try {
            val companyRes = try {
                api.get<CompanyResult>("recruiter/company", token).company
            } catch (e: ApiException) {
                if (e.status == 403 || e.status == 409) null else throw e
            }
            company = companyRes
            if (companyRes != null) {
                cards = api.get<JobCardsResponse>("recruiter/cards", token).cards
                interested = api.get<InterestedResponse>("recruiter/interested", token).swipes
                if (clearStatus) status = ""
            } else {
                cards = emptyList()
                interested = emptyList()
                if (clearStatus) status = "Create or join a company to access the recruiter workspace."
            }
        } catch (e: ApiException) {
            status = if (e.status == 403 || e.status == 409) "Create or join a company to access the recruiter workspace." else e.message
        } catch (e: Exception) { status = e.message ?: "Unable to load workspace." }
    }

    fun run(action: suspend () -> Unit) {
        if (busy) return
        busy = true
        scope.launch { try { action() } catch (e: Exception) { status = e.message ?: "Request failed." } finally { busy = false } }
    }

    val listState = rememberLazyListState()
    LaunchedEffect(token) {
        // Always clear previous session state before loading the active recruiter's data.
        company = null
        cards = emptyList()
        interested = emptyList()
        notices = emptyList()
        showEditor = false
        resetEditor()
        status = ""
        refresh()
    }
    LaunchedEffect(showEditor, editing) {
        if (showEditor) listState.animateScrollToItem(if (status.isNotBlank()) 3 else 2)
    }

    LazyColumn(state = listState, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Box(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp))
                    .background(Brush.horizontalGradient(listOf(NavyDark, BlueAccent))).padding(20.dp)
            ) {
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(40.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.2f)), contentAlignment = Alignment.Center) {
                            Icon(Icons.Default.Dashboard, contentDescription = null, tint = Color.White)
                        }
                        Spacer(Modifier.width(12.dp))
                        Text("Recruiter Dashboard", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = Color.White)
                    }
                    Spacer(Modifier.height(8.dp))
                    Text("Manage job opportunities, candidate likes, and company membership", color = Color.White.copy(alpha = 0.9f), style = MaterialTheme.typography.bodySmall)
                    Spacer(Modifier.height(14.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Surface(color = Color.White.copy(alpha = 0.15f), shape = RoundedCornerShape(12.dp)) {
                            Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Work, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Cards: ${cards.size}", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                        Surface(color = Color.White.copy(alpha = 0.15f), shape = RoundedCornerShape(12.dp)) {
                            Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.People, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Interested: ${interested.size}", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                }
            }
        }

        if (status.isNotBlank()) item {
            Text(status, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("Workspace", "Company", "Alerts").forEach { p ->
                    FilterChip(
                        selected = page == p,
                        onClick = { page = p },
                        label = { Text(p) },
                        shape = RoundedCornerShape(10.dp)
                    )
                }
            }
        }

        if (page == "Company") {
            item { Heading("Company Membership") }
            if (company == null) {
            item {
                Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = Color.White), elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Create New Company", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                        Field("Company Name", name) { name = it }
                        Field("Company Sector", sector) { sector = it }
                        Button(
                            enabled = !busy && name.isNotBlank() && sector.isNotBlank(),
                            onClick = {
                                run {
                                    company = api.post<CompanyResult>("recruiter/company", CompanyInput(name.trim(), sector.trim()), token).company
                                    status = "Company created successfully."; refresh(); page = "Workspace"
                                }
                            },
                            modifier = Modifier.fillMaxWidth().height(44.dp),
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
                        ) { Text("Create Company") }
                    }
                }
            }

            item {
                Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = Color.White), elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Join Existing Company", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                        Field("Invitation Code", code) { code = it }
                        Button(
                            enabled = !busy && code.isNotBlank(),
                            onClick = {
                                run {
                                    company = api.post<CompanyResult>("recruiter/company/join", CompanyJoin(code.trim()), token).company
                                    refresh(); page = "Workspace"
                                }
                            },
                            modifier = Modifier.fillMaxWidth().height(44.dp),
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = TealAccent)
                        ) { Text("Join Company with Code") }

                        HorizontalDivider(color = SurfaceBg)

                        Button(
                            enabled = !busy,
                            onClick = {
                                run {
                                    code = api.post<InvitationResult>("recruiter/company/invitations", emptyMap<String, String>(), token).invitation.code
                                    status = "Generated Invitation Code: $code"
                                }
                            },
                            modifier = Modifier.fillMaxWidth().height(44.dp),
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = PurpleAccent)
                        ) { Text("Generate Invitation Code for Colleague") }
                    }
                }
            }

            }
            company?.let { item {
                Surface(shape = RoundedCornerShape(12.dp), color = Color(0xFFEFF6FF), modifier = Modifier.fillMaxWidth()) {
                    Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Business, contentDescription = null, tint = BlueAccent)
                        Spacer(Modifier.width(10.dp))
                        Text("Current Company: ${it.name} (${it.sector})", fontWeight = FontWeight.Bold, color = NavyDark)
                    }
                }
            } }
        } else if (page == "Alerts") {
            item {
                Button(
                    enabled = !busy,
                    onClick = {
                        run {
                            val result = api.get<NotificationPage>("recruiter/notifications", token)
                            notices = result.notifications; status = "Unread notifications: ${result.unreadCount}"
                        }
                    },
                    shape = RoundedCornerShape(10.dp)
                ) { Text("Check New Like Notifications") }
            }
            items(notices) { item ->
                Card(shape = RoundedCornerShape(12.dp), colors = CardDefaults.cardColors(containerColor = Color.White), modifier = Modifier.fillMaxWidth()) {
                    Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Notifications, contentDescription = null, tint = BlueAccent)
                        Spacer(Modifier.width(10.dp))
                        Text("${item.cardTitle}: ${item.newLikes} new candidate likes", fontWeight = FontWeight.Bold, color = NavyDark)
                    }
                }
            }
        } else {
            item {
                Button(
                    onClick = {
                        if (showEditor) {
                            showEditor = false
                            resetEditor()
                        } else {
                            resetEditor()
                            showEditor = true
                        }
                    },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = if (showEditor) RoseDestructive else BlueAccent)
                ) {
                    Icon(if (showEditor) Icons.Default.Close else Icons.Default.Add, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(if (showEditor) "Close Job Card Editor" else "Create New Job Card", fontWeight = FontWeight.Bold)
                }
            }

            if (showEditor) {
                item {
                    Card(shape = RoundedCornerShape(20.dp), colors = CardDefaults.cardColors(containerColor = Color.White), elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Heading(if (editing == null) "Create Job Vacancy" else "Edit Job Vacancy")
                            Field("Job Title", title) { title = it }
                            Field("Role Description", description) { description = it }
                            Field("Location (e.g. Remote, Berlin)", location) { location = it }
                            WorkspaceDropdownSelector("Employment Type", contract, contractOptions) { contract = it }
                            Field("Required Skills (comma-separated)", tags) { tags = it }
                            Button(
                                enabled = !busy && listOf(title, description, location, contract, tags).all { it.isNotBlank() },
                                onClick = {
                                    run {
                                        val values = tags.split(',').map { it.trim() }.filter { it.isNotEmpty() }.distinct()
                                        val id = editing
                                        if (id == null) {
                                            val res = api.post<JobCardResponse>("recruiter/cards", JobCardInput("JOB", "", "", title.trim(), description.trim(), location.trim(), contract.trim(), values), token)
                                            status = "Job vacancy '${res.card.title}' published successfully!"
                                        } else {
                                            val res = api.patch<JobCardResponse>("recruiter/cards/$id", CardEdit(title.trim(), description.trim(), location.trim(), contract.trim(), values), token)
                                            status = "Job vacancy '${res.card.title}' updated successfully!"
                                        }
                                        resetEditor()
                                        showEditor = false
                                        refresh(clearStatus = false)
                                    }
                                },
                                modifier = Modifier.fillMaxWidth().height(44.dp),
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = EmeraldSuccess)
                            ) { Text(if (editing == null) "Publish Vacancy" else "Save Changes") }
                            TextButton(
                                enabled = !busy,
                                onClick = { showEditor = false; resetEditor() },
                                modifier = Modifier.fillMaxWidth()
                            ) { Text(if (editing != null) "Cancel Edit" else "Cancel") }
                        }
                    }
                }
            }

            item { Heading("My Job Vacancies") }
            if (cards.isEmpty()) item {
                Surface(shape = RoundedCornerShape(12.dp), color = Color.White, modifier = Modifier.fillMaxWidth()) {
                    Text("No job vacancies created yet. Click 'Create New Job Card' above to post an opportunity.", Modifier.padding(16.dp), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            items(cards, key = { it.id }) { card ->
                Card(
                    Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                ) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(card.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                                if (card.companyName.isNotBlank()) {
                                    Text(card.companyName, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = if (card.status == "PUBLISHED") Color(0xFFDCFCE7) else Color(0xFFF1F5F9)
                            ) {
                                Text(
                                    card.status ?: "UNKNOWN",
                                    Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = if (card.status == "PUBLISHED") EmeraldSuccess else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }

                        Text(card.description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

                        @OptIn(ExperimentalLayoutApi::class)
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            if (card.location.isNotBlank()) {
                                Text("📍 ${card.location}", style = MaterialTheme.typography.labelSmall, color = NavyDark)
                            }
                            if (card.contractType.isNotBlank()) {
                                Text("💼 ${normalizeContractType(card.contractType)}", style = MaterialTheme.typography.labelSmall, color = BlueAccent)
                            }
                            if (card.createdAt.isNotBlank()) {
                                Text("📅 Posted ${card.createdAt.take(10)}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }

                        if (card.tags.isNotEmpty()) {
                            @OptIn(ExperimentalLayoutApi::class)
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                card.tags.forEach { tag ->
                                    Surface(shape = RoundedCornerShape(6.dp), color = Color(0xFFEFF6FF)) {
                                        Text(tag, Modifier.padding(horizontal = 8.dp, vertical = 3.dp), style = MaterialTheme.typography.labelSmall, color = BlueAccent)
                                    }
                                }
                            }
                        }

                        HorizontalDivider(color = SurfaceBg)

                        var confirmDelete by remember(card.id) { mutableStateOf(false) }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                            Button(
                                enabled = !busy,
                                onClick = {
                                    editing = card.id
                                    title = card.title
                                    description = card.description
                                    location = card.location
                                    contract = normalizeContractType(card.contractType)
                                    tags = card.tags.joinToString(", ")
                                    showEditor = true
                                },
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = BlueAccent),
                                modifier = Modifier.weight(1f).height(40.dp)
                            ) {
                                Icon(Icons.Default.Edit, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Edit", fontWeight = FontWeight.Bold)
                            }

                            Button(
                                enabled = !busy,
                                onClick = { confirmDelete = true },
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = RoseDestructive),
                                modifier = Modifier.weight(1f).height(40.dp)
                            ) {
                                Icon(Icons.Default.Delete, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Delete", fontWeight = FontWeight.Bold)
                            }
                        }

                        OutlinedButton(
                            enabled = !busy,
                            onClick = {
                                run {
                                    val publishing = card.status != "PUBLISHED"
                                    api.post<Unit>("recruiter/cards/${card.id}/" + if (publishing) "publish" else "unpublish", emptyMap<String, String>(), token)
                                    status = if (publishing) "Vacancy '${card.title}' published." else "Vacancy '${card.title}' unpublished."
                                    refresh(clearStatus = false)
                                }
                            },
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth().height(38.dp)
                        ) { Text(if (card.status == "PUBLISHED") "Unpublish Vacancy" else "Publish Vacancy") }

                        if (confirmDelete) {
                            AlertDialog(
                                onDismissRequest = { confirmDelete = false },
                                title = { Text("Delete job vacancy?") },
                                text = { Text("Are you sure you want to delete '${card.title}'? This will remove it from active feeds and candidate discovery.") },
                                confirmButton = {
                                    Button(
                                        onClick = {
                                            confirmDelete = false
                                            run {
                                                api.delete<Unit>("recruiter/cards/${card.id}", token)
                                                status = "Vacancy '${card.title}' deleted successfully."
                                                refresh(clearStatus = false)
                                            }
                                        },
                                        colors = ButtonDefaults.buttonColors(containerColor = RoseDestructive)
                                    ) { Text("Confirm Delete") }
                                },
                                dismissButton = { TextButton(onClick = { confirmDelete = false }) { Text("Cancel") } }
                            )
                        }
                    }
                }
            }

            item { Heading("Interested Candidates") }
            if (interested.isEmpty()) item {
                Surface(shape = RoundedCornerShape(12.dp), color = Color.White, modifier = Modifier.fillMaxWidth()) {
                    Text("Candidate likes will appear here for review.", Modifier.padding(16.dp), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            items(interested, key = { it.id }) { swipe ->
                Card(
                    Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                ) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(36.dp).clip(CircleShape).background(Color(0xFFEFF6FF)), contentAlignment = Alignment.Center) {
                                Icon(Icons.Default.Person, contentDescription = null, tint = BlueAccent)
                            }
                            Spacer(Modifier.width(10.dp))
                            Column {
                                Text(swipe.candidateDisplayName, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium, color = NavyDark)
                                if (swipe.cardTitle.isNotBlank()) {
                                    Text("Interested in: ${swipe.cardTitle}", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, color = BlueAccent)
                                }
                                if (swipe.candidateSkills.isNotEmpty()) {
                                    Text("Skills: ${swipe.candidateSkills.joinToString(", ")}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                        }

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            Button(
                                enabled = !busy,
                                onClick = { run { api.post<Unit>("recruiter/interested/${swipe.id}/decision", DecisionRequest("ACCEPT"), token); refresh() } },
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = EmeraldSuccess)
                            ) { Text("Accept Candidate") }

                            OutlinedButton(
                                enabled = !busy,
                                onClick = { run { api.post<Unit>("recruiter/interested/${swipe.id}/decision", DecisionRequest("DECLINE"), token); refresh() } },
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, RoseDestructive),
                                colors = ButtonDefaults.outlinedButtonColors(contentColor = RoseDestructive)
                            ) { Text("Decline") }
                        }
                    }
                }
            }

            item { TextButton(enabled = !busy, onClick = { run { refresh() } }) { Text("Refresh Workspace") } }
        }
    }
}

data class MatchDetails(val id: String, val cardId: String, val cardTitle: String?, val companyName: String?, val candidateDisplayName: String?, val recruiterDisplayName: String?, val status: String, val lastMessage: String?)
data class MatchPage(val matches: List<MatchDetails>)
data class ApplicationInput(val message: String)
data class ApplicationDetails(val id: String, val message: String, val cvAvailable: Boolean)
data class ApplicationPage(val application: ApplicationDetails)

@Composable
fun MatchWorkspace(api: ApiClient, token: String, role: String, onNavigateToFeed: (() -> Unit)? = null) {
    val scope = rememberCoroutineScope()
    var matches by remember { mutableStateOf<List<MatchDetails>>(emptyList()) }
    var selected by remember { mutableStateOf<MatchDetails?>(null) }
    var messages by remember { mutableStateOf<List<ChatMessage>>(emptyList()) }
    var text by remember { mutableStateOf("") }
    var application by remember { mutableStateOf("") }
    var reason by remember { mutableStateOf("") }
    var reportId by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var confirmEnd by remember { mutableStateOf(false) }
    var cursor by remember { mutableStateOf<String?>(null) }
    var cv by remember { mutableStateOf<ByteArray?>(null) }
    var cvName by remember { mutableStateOf("") }
    var downloadBytes by remember { mutableStateOf<ByteArray?>(null) }
    val context = LocalContext.current

    val pickCv = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            busy = true
            scope.launch {
                try {
                    val bytes = withContext(Dispatchers.IO) {
                        context.contentResolver.openInputStream(uri)?.use { input ->
                            val out = java.io.ByteArrayOutputStream()
                            val buffer = ByteArray(8192)
                            while (true) {
                                val n = input.read(buffer); if (n < 0) break
                                require(out.size() + n <= 5 * 1024 * 1024) { "PDF exceeds 5 MB limit." }
                                out.write(buffer, 0, n)
                            }; out.toByteArray()
                        } ?: error("Cannot read selected file.")
                    }
                    require(bytes.size >= 5 && String(bytes, 0, 5, Charsets.US_ASCII) == "%PDF-") { "Select a valid PDF document." }
                    cv = bytes; cvName = "PDF selected (${bytes.size} bytes)"; status = ""
                } catch (e: Exception) { status = e.message ?: "Could not read PDF." }
                finally { busy = false }
            }
        }
    }

    val saveCv = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { uri ->
        val bytes = downloadBytes
        if (uri != null && bytes != null) {
            busy = true
            scope.launch {
                try {
                    withContext(Dispatchers.IO) { context.contentResolver.openOutputStream(uri)?.use { it.write(bytes) } ?: error("Cannot write file.") }
                    status = "CV saved successfully."
                } catch (e: Exception) { status = e.message ?: "Save failed." }
                finally { busy = false; downloadBytes = null }
            }
        } else downloadBytes = null
    }

    suspend fun refresh() {
        matches = api.get<MatchPage>("matches", token).matches
        status = if (matches.isEmpty()) "No matches established yet." else ""
    }

    suspend fun chat(id: String) {
        val page = api.get<ChatPage>("matches/$id/messages", token)
        messages = page.messages; cursor = page.nextCursor
    }

    fun run(action: suspend () -> Unit) {
        if (busy) return
        busy = true
        scope.launch { try { action() } catch (e: Exception) { status = e.message ?: "Request failed." } finally { busy = false } }
    }

    LaunchedEffect(token) { run { refresh() } }
    val current = selected

    if (current == null) {
        Column(Modifier.fillMaxSize()) {
            Row(
                Modifier.fillMaxWidth().padding(bottom = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Matches & Conversations", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                TextButton(enabled = !busy, onClick = { run { refresh() } }) {
                    Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Refresh")
                }
            }

            if (busy && matches.isEmpty()) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        CircularProgressIndicator(color = BlueAccent)
                        Text("Loading matches…", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            } else if (status.isNotBlank() && matches.isEmpty() && status != "No matches established yet.") {
                Box(Modifier.fillMaxSize().padding(16.dp), contentAlignment = Alignment.Center) {
                    Card(
                        shape = RoundedCornerShape(20.dp),
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                    ) {
                        Column(
                            Modifier.fillMaxWidth().padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Icon(Icons.Default.Info, contentDescription = null, tint = RoseDestructive, modifier = Modifier.size(40.dp))
                            Text("Unable to Load Matches", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                            Text(status, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                            Button(
                                onClick = { run { status = ""; refresh() } },
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
                            ) { Text("Retry") }
                        }
                    }
                }
            } else if (matches.isEmpty()) {
                Box(
                    Modifier.fillMaxSize().padding(20.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Card(
                        shape = RoundedCornerShape(24.dp),
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        elevation = CardDefaults.cardElevation(defaultElevation = 3.dp)
                    ) {
                        Column(
                            Modifier.fillMaxWidth().padding(28.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            Surface(
                                shape = CircleShape,
                                color = Color(0xFFEFF6FF),
                                modifier = Modifier.size(72.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(Icons.Default.Favorite, contentDescription = null, tint = BlueAccent, modifier = Modifier.size(36.dp))
                                }
                            }

                            Text("No Matches Yet", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, color = NavyDark)

                            Text(
                                "Your matches will appear here when a recruiter connects with your application. Explore available opportunities and like the jobs that interest you.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                textAlign = androidx.compose.ui.text.style.TextAlign.Center
                            )

                            if (onNavigateToFeed != null) {
                                Button(
                                    onClick = { onNavigateToFeed() },
                                    modifier = Modifier.fillMaxWidth().height(48.dp),
                                    shape = RoundedCornerShape(12.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
                                ) {
                                    Icon(Icons.Default.Explore, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(8.dp))
                                    Text("Explore Opportunities", fontWeight = FontWeight.Bold)
                                }
                            }

                            TextButton(
                                enabled = !busy,
                                onClick = { run { refresh() } }
                            ) {
                                Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Refresh Matches", style = MaterialTheme.typography.labelMedium)
                            }
                        }
                    }
                }
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    items(matches, key = { it.id }) { m ->
                        Card(
                            Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = Color.White),
                            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                        ) {
                            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(m.cardTitle ?: "Position", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium, color = NavyDark, modifier = Modifier.weight(1f))
                                    Surface(shape = RoundedCornerShape(8.dp), color = Color(0xFFEFF6FF)) {
                                        Text(m.status, Modifier.padding(horizontal = 8.dp, vertical = 2.dp), style = MaterialTheme.typography.labelSmall, color = BlueAccent, fontWeight = FontWeight.Bold)
                                    }
                                }
                                Text("Company: ${m.companyName ?: "N/A"}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Text("Party: ${m.candidateDisplayName ?: m.recruiterDisplayName ?: "Unknown"}", style = MaterialTheme.typography.bodySmall)
                                m.lastMessage?.let { Text("Last msg: $it", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                                Button(
                                    enabled = !busy,
                                    onClick = { selected = m; messages = emptyList(); cursor = null; cv = null; cvName = ""; text = ""; application = ""; reason = ""; reportId = ""; run { chat(m.id); status = "" } },
                                    modifier = Modifier.fillMaxWidth().height(40.dp),
                                    shape = RoundedCornerShape(10.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
                                ) { Text("Open Conversation") }
                            }
                        }
                    }
                }
            }
        }
    } else {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            item { Heading("Match Details") }
            if (status.isNotBlank()) item { Text(status, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            item { TextButton(onClick = { selected = null; status = "" }) { Text("← Back to Matches") } }
            item {
                Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                    Column(Modifier.padding(16.dp)) {
                        Text(current.cardTitle ?: "Position", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                        Text("Company: ${current.companyName ?: "N/A"} · Status: ${current.status}", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
            item { Heading("Chat Messages") }
            item { TextButton(enabled = !busy, onClick = { run { chat(current.id); status = "" } }) { Text("Refresh Messages") } }

            if (cursor != null) item {
                TextButton(enabled = !busy, onClick = {
                    run {
                        val before = java.net.URLEncoder.encode(cursor!!, "UTF-8")
                        val page = api.get<ChatPage>("matches/${current.id}/messages?before=$before", token)
                        messages = (page.messages + messages).distinctBy { it.id }; cursor = page.nextCursor
                    }
                }) { Text("Load Older Messages") }
            }

            items(messages, key = { it.id }) { msg ->
                Card(
                    Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White)
                ) {
                    Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(msg.body, style = MaterialTheme.typography.bodyMedium, color = NavyDark)
                        Text(msg.createdAt, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Field("Report reason", if (reportId == msg.id) reason else "") { reportId = msg.id; reason = it }
                        TextButton(
                            enabled = !busy && reportId == msg.id && reason.isNotBlank(),
                            onClick = {
                                run {
                                    api.post<Unit>("reports", ReportInput("MESSAGE", msg.id, reason.trim()), token); reason = ""; reportId = ""; status = "Report submitted."
                                }
                            }
                        ) { Text("Report Message") }
                    }
                }
            }

            item { Field("Type message...", text) { text = it } }
            item {
                Button(
                    enabled = !busy && text.isNotBlank() && text.length <= 1000 && current.status == "MATCHED",
                    onClick = {
                        run {
                            api.post<Unit>("matches/${current.id}/messages", MessageInput(text.trim()), token); text = ""; chat(current.id); status = ""
                        }
                    },
                    modifier = Modifier.fillMaxWidth().height(44.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
                ) { Text("Send Message") }
            }

            if (role == "candidate") {
                item { Heading("Job Application") }
                item { Field("Application Message", application) { application = it } }
                item { TextButton(enabled = !busy, onClick = { pickCv.launch(arrayOf("application/pdf")) }) { Text("Attach PDF CV (optional, max 5 MB)") } }
                if (cv != null) item {
                    Surface(shape = RoundedCornerShape(8.dp), color = Color(0xFFEFF6FF)) {
                        Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(cvName, style = MaterialTheme.typography.bodySmall, color = BlueAccent, modifier = Modifier.weight(1f))
                            TextButton(onClick = { cv = null; cvName = "" }) { Text("Remove") }
                        }
                    }
                }
                item {
                    Button(
                        enabled = !busy && application.isNotBlank() && application.length <= 2000 && current.status == "MATCHED",
                        onClick = {
                            run {
                                val pdf = cv
                                if (pdf == null) api.post<ApplicationPage>("matches/${current.id}/application", ApplicationInput(application.trim()), token)
                                else api.applyWithCv("matches/${current.id}/application", application.trim(), pdf, token)
                                status = "Application submitted successfully."; application = ""; cv = null; cvName = ""
                            }
                        },
                        modifier = Modifier.fillMaxWidth().height(44.dp),
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldSuccess)
                    ) { Text("Submit Job Application") }
                }
            } else {
                item {
                    Button(
                        enabled = !busy,
                        onClick = {
                            run {
                                downloadBytes = api.download("matches/${current.id}/application/cv", token)
                                saveCv.launch("application.pdf")
                            }
                        },
                        shape = RoundedCornerShape(10.dp)
                    ) { Text("Download Candidate CV PDF") }
                }
                item {
                    Button(
                        enabled = !busy,
                        onClick = {
                            run {
                                val a = api.get<ApplicationPage>("matches/${current.id}/application", token).application
                                status = "Application Message: ${a.message} (CV available: ${a.cvAvailable})"
                            }
                        },
                        shape = RoundedCornerShape(10.dp)
                    ) { Text("View Application Details") }
                }
            }

            item { Heading("Report & End Match") }
            item { Field("Reason for reporting card", reason) { reason = it } }
            item {
                TextButton(
                    enabled = !busy && reason.isNotBlank(),
                    onClick = { run { api.post<Unit>("reports", ReportInput("CARD", current.cardId, reason.trim()), token); reason = ""; status = "Report submitted." } }
                ) { Text("Submit Report") }
            }
            item {
                Button(
                    onClick = { confirmEnd = true },
                    colors = ButtonDefaults.buttonColors(containerColor = RoseDestructive),
                    modifier = Modifier.fillMaxWidth().height(44.dp),
                    shape = RoundedCornerShape(10.dp)
                ) { Text("End Match Conversation") }
            }

            if (confirmEnd) item {
                AlertDialog(
                    onDismissRequest = { confirmEnd = false },
                    title = { Text("End this match?") },
                    text = { Text("This will close the conversation and cannot be undone.") },
                    confirmButton = {
                        Button(
                            onClick = { confirmEnd = false; run { api.postEmpty<Unit>("matches/${current.id}/unmatch", token); selected = null; refresh() } },
                            colors = ButtonDefaults.buttonColors(containerColor = RoseDestructive)
                        ) { Text("End Match") }
                    },
                    dismissButton = { TextButton(onClick = { confirmEnd = false }) { Text("Cancel") } }
                )
            }
        }
    }
}

@Composable
fun AccountWorkspace(api: ApiClient, token: String, onDeleted: () -> Unit) {
    val scope = rememberCoroutineScope()
    var confirm by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    val context = LocalContext.current
    var exportBytes by remember { mutableStateOf<ByteArray?>(null) }

    val saveExport = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        val bytes = exportBytes
        if (uri != null && bytes != null) {
            busy = true
            scope.launch {
                try {
                    withContext(Dispatchers.IO) { context.contentResolver.openOutputStream(uri)?.use { it.write(bytes) } ?: error("Cannot write file.") }
                    status = "Account data exported successfully."
                } catch (e: Exception) { status = e.message ?: "Export failed." }
                finally { busy = false; exportBytes = null }
            }
        } else exportBytes = null
    }

    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Heading("Account Settings & Data Governance")

        Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = Color.White), elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Export Personal Data (GDPR)", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                Text("Download a JSON archive of your account details, profile background, swipes, matches, and application data.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Button(
                    enabled = !busy,
                    onClick = {
                        busy = true; scope.launch {
                            try { exportBytes = api.download("account/export", token); saveExport.launch("adoptajob-data.json") }
                            catch (e: Exception) { status = e.message ?: "Export failed." }
                            finally { busy = false }
                        }
                    },
                    modifier = Modifier.fillMaxWidth().height(44.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
                ) {
                    Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Export Account Data JSON")
                }
            }
        }

        Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = Color.White), elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Delete Account", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = RoseDestructive)
                Text("Permanently delete your account and personal data from the server. This action cannot be undone.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Button(
                    enabled = !busy,
                    onClick = { confirm = true },
                    modifier = Modifier.fillMaxWidth().height(44.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = RoseDestructive)
                ) {
                    Icon(Icons.Default.Delete, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Delete Account Permanently")
                }
            }
        }

        if (status.isNotBlank()) {
            Text(status, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }

        if (confirm) {
            AlertDialog(
                onDismissRequest = { confirm = false },
                title = { Text("Delete account permanently?") },
                text = { Text("Your account, profile background, and personal credentials will be removed from the server. This action cannot be undone.") },
                confirmButton = {
                    Button(
                        onClick = {
                            confirm = false
                            busy = true
                            scope.launch {
                                try {
                                    api.delete<Unit>("account", token)
                                    onDeleted()
                                } catch (e: Exception) {
                                    status = e.message?.takeIf { it.isNotBlank() } ?: "Account deletion failed. Please check your network connection and try again."
                                } finally { busy = false }
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = RoseDestructive)
                    ) { Text("Confirm Delete Account") }
                },
                dismissButton = {
                    TextButton(onClick = { confirm = false }) { Text("Cancel") }
                }
            )
        }

        Spacer(Modifier.height(8.dp))
        Text(
            "AdoptAJob — Development Build 2026.12.28",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.align(Alignment.CenterHorizontally)
        )
    }
}
