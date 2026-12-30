package com.adoptajob.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.adoptajob.android.data.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.UUID

// Commercial Design System Palette
private val NavyDark = Color(0xFF0F172A)
private val NavyPrimary = Color(0xFF1E293B)
private val BlueAccent = Color(0xFF2563EB)
private val PurpleAccent = Color(0xFF7C3AED)
private val TealAccent = Color(0xFF0D9488)
private val SurfaceBg = Color(0xFFF8FAFC)
private val EmeraldSuccess = Color(0xFF10B981)
private val RoseDestructive = Color(0xFFEF4444)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val api = ApiClient(BuildConfig.API_BASE_URL)
        val session = SessionStore(this)
        setContent {
            MaterialTheme(
                colorScheme = lightColorScheme(
                    primary = NavyPrimary,
                    secondary = BlueAccent,
                    tertiary = TealAccent,
                    background = SurfaceBg,
                    surface = Color.White,
                    primaryContainer = Color(0xFFEFF6FF),
                    secondaryContainer = Color(0xFFF1F5F9),
                    onPrimary = Color.White,
                    onSurface = Color(0xFF0F172A),
                    onSurfaceVariant = Color(0xFF475569),
                )
            ) { AdoptAJobApp(api, session) }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DropdownSelector(
    label: String,
    selected: String,
    options: List<String>,
    onSelect: (String) -> Unit
) {
    var expanded by remember { mutableStateOf(value = false) }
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
            modifier = Modifier.menuAnchor(MenuAnchorType.PrimaryNotEditable).fillMaxWidth()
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
private fun AdoptAJobApp(api: ApiClient, session: SessionStore) {
    var token by remember { mutableStateOf(session.token()) }
    var role by remember { mutableStateOf("candidate") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("") }
    var companyName by remember { mutableStateOf("") }
    var companySector by remember { mutableStateOf("") }
    var ageConfirmed by remember { mutableStateOf(false) }
    var privacyAccepted by remember { mutableStateOf(false) }
    var registerMode by remember { mutableStateOf(false) }
    var cards by remember { mutableStateOf<List<JobCard>>(emptyList()) }
    var message by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }
    var likedCount by remember { mutableIntStateOf(0) }
    var passedCount by remember { mutableIntStateOf(0) }
    var availableCount by remember { mutableIntStateOf(0) }
    var selectedTab by remember { mutableStateOf("Feed") }
    var confirmSignOut by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    fun reportError(t: Throwable) { message = t.message ?: "Something went wrong. Please try again." }

    suspend fun loadFeed() {
        val active = token ?: return
        loading = true
        try {
            val res = api.get<FeedResponse>("candidate/feed", active)
            cards = res.cards
            if (res.activity != null) {
                availableCount = res.activity.availableCount
                likedCount = res.activity.likedCount
                passedCount = res.activity.passedCount
            } else {
                availableCount = res.cards.size
            }
            message = if (cards.isEmpty()) "No opportunities are available yet." else null
        } catch (t: Throwable) { reportError(t) }
        finally { loading = false }
    }

    LaunchedEffect(token) {
        val active = token
        if (active != null) {
            try {
                val current = api.get<MeResponse>("auth/me", active)
                role = current.user.role.lowercase()
                selectedTab = if (role == "candidate") "Feed" else "Recruiter"
                if (role == "candidate") loadFeed()
            } catch (t: Throwable) {
                if ((t is ApiException) && (t.status == 401)) { session.clear(); token = null }
                reportError(t)
            }
        }
    }

    LaunchedEffect(token, role, selectedTab) {
        if (token != null && role == "candidate" && selectedTab == "Feed") {
            loadFeed()
        }
    }

    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        if (token == null) {
            AuthScreen(
                api,
                email, { email = it }, password, { password = it },
                displayName, { displayName = it },
                companyName, { companyName = it },
                companySector, { companySector = it },
                role, { role = it },
                ageConfirmed, { ageConfirmed = it },
                privacyAccepted, { privacyAccepted = it },
                registerMode, {
                     registerMode = it
                     ageConfirmed = false
                     privacyAccepted = false
                     message = null
                 },
                loading, message,
                onSubmit = {
                    if (registerMode && (!ageConfirmed || !privacyAccepted)) {
                        message = "Please confirm the age requirement and accept the privacy notice."
                    } else if (registerMode && displayName.isBlank()) {
                        message = "Please enter your full name."
                    } else if (registerMode && (role == "recruiter") && (companyName.isBlank() != companySector.isBlank())) {
                        message = "Enter both company fields or leave both blank to join later."
                    } else {
                        loading = true
                        message = null
                        scope.launch {
                            try {
                                val result = if (registerMode) {
                                    api.post<AuthResponse>(
                                        "auth/register",
                                        RegisterRequest(
                                            email = email.trim(), password = password, role = role,
                                            displayName = displayName.trim(), ageConfirmed = ageConfirmed,
                                            privacyAccepted = privacyAccepted,
                                            companyName = companyName.trim().takeIf { role == "recruiter" },
                                            companySector = companySector.trim().takeIf { role == "recruiter" }
                                        )
                                    )
                                } else {
                                    api.post<AuthResponse>("auth/login", LoginRequest(email.trim(), password))
                                }
                                session.save(result.token)
                                ageConfirmed = false
                                privacyAccepted = false
                                message = null
                                token = result.token
                                role = result.user.role.lowercase()
                                selectedTab = if (role == "candidate") "Feed" else "Recruiter"
                            } catch (t: Throwable) { reportError(t) }
                            finally { loading = false }
                        }
                    }
                }
            )
        } else {
            Column(Modifier.fillMaxSize().statusBarsPadding().padding(horizontal = 16.dp, vertical = 8.dp)) {
                // Top Header Navigation Bar
                Row(
                    Modifier.fillMaxWidth().padding(vertical = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            Modifier.size(40.dp).clip(RoundedCornerShape(12.dp))
                                .background(Brush.linearGradient(listOf(BlueAccent, PurpleAccent))),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Default.Work, contentDescription = null, tint = Color.White, modifier = Modifier.size(22.dp))
                        }
                        Spacer(Modifier.width(10.dp))
                        Column {
                            Text("AdoptAJob", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = NavyDark)
                            Text(if (role == "candidate") "Candidate Space" else "Recruiter Space", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.labelSmall)
                        }
                    }
                    OutlinedButton(
                        onClick = { confirmSignOut = true },
                        shape = RoundedCornerShape(12.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                    ) {
                        Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Sign out", style = MaterialTheme.typography.labelMedium)
                    }
                }

                if (confirmSignOut) {
                    AlertDialog(
                        onDismissRequest = { confirmSignOut = false },
                        title = { Text("Sign out of AdoptAJob?") },
                        text = { Text("Are you sure you want to sign out of your account? Your active session will be cleared.") },
                        confirmButton = {
                            Button(
                                onClick = {
                                    confirmSignOut = false
                                    val oldToken = token
                                    session.clear()
                                    token = null
                                    email = ""
                                    password = ""
                                    displayName = ""
                                    companyName = ""
                                    companySector = ""
                                    registerMode = false
                                    ageConfirmed = false
                                    privacyAccepted = false
                                    selectedTab = "Feed"
                                    cards = emptyList()
                                    availableCount = 0
                                    likedCount = 0
                                    passedCount = 0
                                    message = null
                                    scope.launch {
                                        runCatching { api.postEmpty<Unit>("auth/logout", oldToken) }
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = RoseDestructive)
                            ) { Text("Sign out") }
                        },
                        dismissButton = {
                            TextButton(onClick = { confirmSignOut = false }) { Text("Cancel") }
                        }
                    )
                }

                Spacer(Modifier.height(10.dp))

                // Navigation Tabs
                val tabs = if (role == "candidate") listOf("Feed", "Profile", "Matches", "Account") else listOf("Recruiter", "Matches", "Account")
                Surface(shape = RoundedCornerShape(18.dp), color = Color.White, shadowElevation = 1.dp) {
                    Row(Modifier.fillMaxWidth().padding(4.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
                        tabs.forEach { tab ->
                            val icon = when (tab) {
                                "Feed" -> Icons.Default.Explore
                                "Profile" -> Icons.Default.Person
                                "Matches" -> Icons.Default.Favorite
                                "Recruiter" -> Icons.Default.Dashboard
                                else -> Icons.Default.Settings
                            }
                            val active = selectedTab == tab
                            Surface(
                                onClick = { selectedTab = tab },
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(14.dp),
                                color = if (active) BlueAccent else Color.Transparent
                            ) {
                                Column(Modifier.padding(vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                                    Icon(icon, contentDescription = tab, tint = if (active) Color.White else MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(20.dp))
                                    Spacer(Modifier.height(2.dp))
                                    Text(tab, style = MaterialTheme.typography.labelSmall, fontWeight = if (active) FontWeight.Bold else FontWeight.Normal, color = if (active) Color.White else MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                        }
                    }
                }

                Spacer(Modifier.height(12.dp))

                // Workspace Content
                Box(Modifier.weight(1f)) {
                    when {
                        (role == "candidate") && (selectedTab == "Feed") -> CandidateFeed(
                            cards, loading, message,
                            availableCount = availableCount,
                            likedCount = likedCount,
                            passedCount = passedCount,
                            onRefresh = { scope.launch { loadFeed() } },
                            onNavigateToProfile = { selectedTab = "Profile" },
                            onTabSelect = { selectedTab = it },
                            onReport = { card, reason ->
                                scope.launch {
                                    try { api.post<Unit>("reports", ReportInput("CARD", card.id, reason), token); message = "Report submitted successfully." }
                                    catch (t: Throwable) { reportError(t) }
                                }
                            },
                            onSwipe = { card, action ->
                                loading = true
                                scope.launch {
                                    try {
                                        api.post<Unit>(
                                            "candidate/swipes",
                                            SwipeRequest(card.id, action),
                                            token,
                                            mapOf("Idempotency-Key" to UUID.randomUUID().toString())
                                        )
                                        if (action == "LIKE") likedCount++
                                        else if (action == "PASS") passedCount++
                                        cards = cards.filterNot { it.id == card.id }
                                        availableCount = (availableCount - 1).coerceAtLeast(0)
                                        if (cards.isEmpty() && availableCount > 0) {
                                            loadFeed()
                                        } else {
                                            message = if (cards.isEmpty()) "No more cards available. Tap Refresh to check for new postings." else null
                                        }
                                    } catch (t: Throwable) { reportError(t) }
                                    finally { loading = false }
                                }
                            }
                        )
                        role == "candidate" && selectedTab == "Profile" -> CandidateProfileScreen(api, token, ::reportError, onSaved = { scope.launch { loadFeed() } })
                        selectedTab == "Matches" -> MatchWorkspace(api, token!!, role, onNavigateToFeed = { selectedTab = "Feed" })
                        selectedTab == "Account" -> AccountWorkspace(api, token!!, onDeleted = {
                            session.clear()
                            token = null
                            email = ""
                            password = ""
                            displayName = ""
                            registerMode = true
                            ageConfirmed = false
                            privacyAccepted = false
                            companyName = ""
                            companySector = ""
                            selectedTab = "Feed"
                            availableCount = 0
                            likedCount = 0
                            passedCount = 0
                            cards = emptyList()
                            message = "Your account has been permanently deleted."
                        })
                        role == "recruiter" && selectedTab == "Recruiter" -> RecruiterWorkspace(api, token!!)
                        else -> Notice("This section is not available for this account role.")
                    }
                }

                message?.let {
                    Surface(
                        modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.errorContainer
                    ) {
                        Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Info, contentDescription = null, tint = MaterialTheme.colorScheme.error, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text(it, color = MaterialTheme.colorScheme.onErrorContainer, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AuthScreen(
    api: ApiClient,
    email: String, onEmail: (String) -> Unit,
    password: String, onPassword: (String) -> Unit,
    displayName: String, onDisplayName: (String) -> Unit,
    companyName: String, onCompanyName: (String) -> Unit,
    companySector: String, onCompanySector: (String) -> Unit,
    role: String, onRole: (String) -> Unit,
    ageConfirmed: Boolean, onAgeConfirmed: (Boolean) -> Unit,
    privacyAccepted: Boolean, onPrivacyAccepted: (Boolean) -> Unit,
    register: Boolean, onRegister: (Boolean) -> Unit,
    loading: Boolean, message: String?, onSubmit: () -> Unit
) {
    var passwordVisible by remember { mutableStateOf(false) }
    var showForgotPasswordDialog by remember { mutableStateOf(false) }
    var recoveryEmail by remember { mutableStateOf(email) }
    var recoveryCode by remember { mutableStateOf("") }
    var newPassword by remember { mutableStateOf("") }
    var confirmNewPassword by remember { mutableStateOf("") }
    var recoveryStatus by remember { mutableStateOf("") }
    var recoveryLoading by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Column(
        Modifier.fillMaxSize().statusBarsPadding().verticalScroll(rememberScrollState()).padding(20.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp))
                .background(Brush.horizontalGradient(listOf(NavyDark, BlueAccent))).padding(24.dp)
        ) {
            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(44.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.2f)), contentAlignment = Alignment.Center) {
                        Icon(Icons.Default.Work, contentDescription = null, tint = Color.White, modifier = Modifier.size(24.dp))
                    }
                    Spacer(Modifier.width(12.dp))
                    Text("AdoptAJob", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold, color = Color.White)
                }
                Spacer(Modifier.height(10.dp))
                Text("Swipe right on your next career move.", style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = 0.9f))
            }
        }

        Spacer(Modifier.height(20.dp))

        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = Color.White),
            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
        ) {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(if (register) "Create your account" else "Welcome back", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = NavyDark)

                OutlinedTextField(
                    value = email,
                    onValueChange = onEmail,
                    modifier = Modifier.fillMaxWidth(),
                    label = { Text("Email address") },
                    singleLine = true,
                    leadingIcon = { Icon(Icons.Default.Email, contentDescription = null) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    shape = RoundedCornerShape(12.dp)
                )

                OutlinedTextField(
                    value = password,
                    onValueChange = onPassword,
                    modifier = Modifier.fillMaxWidth(),
                    label = { Text("Password") },
                    singleLine = true,
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                    trailingIcon = {
                        IconButton(onClick = { passwordVisible = !passwordVisible }) {
                            Icon(if (passwordVisible) Icons.Default.Visibility else Icons.Default.VisibilityOff, contentDescription = null)
                        }
                    },
                    visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                    shape = RoundedCornerShape(12.dp)
                )

                if (!register) {
                    TextButton(
                        onClick = { recoveryEmail = email; recoveryStatus = ""; showForgotPasswordDialog = true },
                        modifier = Modifier.align(Alignment.End)
                    ) {
                        Text("Forgot Password?", style = MaterialTheme.typography.labelMedium, color = BlueAccent)
                    }
                }

                if (register) {
                    OutlinedTextField(
                        value = displayName,
                        onValueChange = onDisplayName,
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Full name") },
                        singleLine = true,
                        leadingIcon = { Icon(Icons.Default.Person, contentDescription = null) },
                        shape = RoundedCornerShape(12.dp)
                    )

                    Text("I am joining as a:", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(
                            selected = role == "candidate",
                            onClick = { onRole("candidate") },
                            label = { Text("Candidate") },
                            leadingIcon = { Icon(Icons.Default.Person, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            shape = RoundedCornerShape(10.dp)
                        )
                        FilterChip(
                            selected = role == "recruiter",
                            onClick = { onRole("recruiter") },
                            label = { Text("Recruiter") },
                            leadingIcon = { Icon(Icons.Default.Business, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            shape = RoundedCornerShape(10.dp)
                        )
                    }

                    if (role == "recruiter") {
                        OutlinedTextField(
                            value = companyName,
                            onValueChange = onCompanyName,
                            modifier = Modifier.fillMaxWidth(),
                            label = { Text("Company name (optional)") },
                            singleLine = true,
                            leadingIcon = { Icon(Icons.Default.Business, contentDescription = null) },
                            shape = RoundedCornerShape(12.dp)
                        )
                        OutlinedTextField(
                            value = companySector,
                            onValueChange = onCompanySector,
                            modifier = Modifier.fillMaxWidth(),
                            label = { Text("Company sector (optional)") },
                            singleLine = true,
                            leadingIcon = { Icon(Icons.Default.Category, contentDescription = null) },
                            shape = RoundedCornerShape(12.dp)
                        )
                        Text("Note: Leave both blank to join an existing company via invitation code after sign-in.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }

                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = SurfaceBg,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(
                                "Privacy & Data Notice: AdoptAJob processes account details, profile background, card swipes (likes, passes, flags), and messages to provide recruitment matching. Account data is kept until account deletion or 12 months of inactivity.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Checkbox(checked = ageConfirmed, onCheckedChange = onAgeConfirmed)
                                Text("I confirm that I meet the minimum age requirement.", style = MaterialTheme.typography.bodySmall)
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Checkbox(checked = privacyAccepted, onCheckedChange = onPrivacyAccepted)
                                Text("I accept the privacy policy & terms.", style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                }

                message?.let {
                    Text(it, color = RoseDestructive, style = MaterialTheme.typography.bodySmall)
                }

                Button(
                    onClick = onSubmit,
                    enabled = !loading && email.isNotBlank() && password.length >= 8,
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
                ) {
                    if (loading) CircularProgressIndicator(modifier = Modifier.size(20.dp), color = Color.White)
                    else Text(if (register) "Create Account" else "Sign In", fontWeight = FontWeight.Bold)
                }

                TextButton(
                    onClick = { onRegister(!register) },
                    modifier = Modifier.align(Alignment.CenterHorizontally)
                ) {
                    Text(if (register) "Already have an account? Sign in" else "New to AdoptAJob? Create account")
                }
            }
        }
    }

    if (showForgotPasswordDialog) {
        AlertDialog(
            onDismissRequest = { showForgotPasswordDialog = false },
            title = { Text("Password Recovery") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Enter your registered email address to receive a single-use recovery code.", style = MaterialTheme.typography.bodySmall)
                    OutlinedTextField(
                        value = recoveryEmail,
                        onValueChange = { recoveryEmail = it },
                        label = { Text("Registered Email") },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp)
                    )
                    OutlinedTextField(
                        value = recoveryCode,
                        onValueChange = { recoveryCode = it },
                        label = { Text("Recovery Code (e.g. 123456)") },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp)
                    )
                    OutlinedTextField(
                        value = newPassword,
                        onValueChange = { newPassword = it },
                        label = { Text("New Password (min 8 chars)") },
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp)
                    )
                    OutlinedTextField(
                        value = confirmNewPassword,
                        onValueChange = { confirmNewPassword = it },
                        label = { Text("Confirm New Password") },
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp)
                    )
                    if (recoveryStatus.isNotBlank()) {
                        Text(recoveryStatus, style = MaterialTheme.typography.bodySmall, color = BlueAccent)
                    }
                }
            },
            confirmButton = {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        enabled = !recoveryLoading && recoveryEmail.isNotBlank(),
                        onClick = {
                            recoveryLoading = true
                            scope.launch {
                                try {
                                    val res = api.post<ForgotPasswordResponse>("auth/forgot-password", ForgotPasswordRequest(recoveryEmail.trim()))
                                    recoveryStatus = res.message
                                    res.devCode?.let { recoveryCode = it }
                                } catch (e: Exception) {
                                    recoveryStatus = e.message ?: "Request failed."
                                } finally { recoveryLoading = false }
                            }
                        }
                    ) { Text("Request Code") }

                    Button(
                        enabled = !recoveryLoading && recoveryEmail.isNotBlank() && recoveryCode.isNotBlank() && newPassword.length >= 8 && newPassword == confirmNewPassword,
                        onClick = {
                            recoveryLoading = true
                            scope.launch {
                                try {
                                    val res = api.post<GenericMessageResponse>("auth/reset-password", ResetPasswordRequest(recoveryEmail.trim(), recoveryCode.trim(), newPassword))
                                    recoveryStatus = res.message
                                    onPassword(newPassword)
                                    showForgotPasswordDialog = false
                                } catch (e: Exception) {
                                    recoveryStatus = e.message ?: "Reset failed."
                                } finally { recoveryLoading = false }
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
                    ) { Text("Set New Password") }
                }
            },
            dismissButton = {
                TextButton(onClick = { showForgotPasswordDialog = false }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun ProfileIncompleteNotice(onNavigateToProfile: () -> Unit) {
    Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = Color.White),
            elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
        ) {
            Column(
                Modifier.fillMaxWidth().padding(28.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Surface(
                    shape = CircleShape,
                    color = Color(0xFFFEF3C7),
                    modifier = Modifier.size(56.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Default.Warning, contentDescription = null, tint = Color(0xFFD97706), modifier = Modifier.size(28.dp))
                    }
                }
                Text("Profile Incomplete", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = NavyDark)
                Text(
                    "To unlock job discovery and start liking opportunities, you must complete your background profile (education, experience, skills) and upload your master PDF CV.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center
                )
                Button(
                    onClick = onNavigateToProfile,
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
                ) {
                    Icon(Icons.Default.Person, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Complete Profile & Upload CV", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun CandidateActivityDashboard(
    availableCount: Int,
    likedCount: Int,
    passedCount: Int,
    onTabSelect: (String) -> Unit
) {
    Column(Modifier.fillMaxWidth().padding(bottom = 8.dp)) {
        Text("Your Opportunity Activity", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = NavyDark)
        Spacer(Modifier.height(6.dp))
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Card(
                onClick = { },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(14.dp),
                colors = CardDefaults.cardColors(containerColor = Color(0xFFEFF6FF)),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(Modifier.padding(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Default.Work, contentDescription = null, tint = BlueAccent, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.height(2.dp))
                    Text(availableCount.toString(), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                    Text("Available", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }

            Card(
                onClick = { onTabSelect("Matches") },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(14.dp),
                colors = CardDefaults.cardColors(containerColor = Color(0xFFDCFCE7)),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(Modifier.padding(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Default.Favorite, contentDescription = null, tint = EmeraldSuccess, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.height(2.dp))
                    Text(likedCount.toString(), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                    Text("Liked", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }

            Card(
                onClick = { },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(14.dp),
                colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2)),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(Modifier.padding(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Default.Close, contentDescription = null, tint = RoseDestructive, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.height(2.dp))
                    Text(passedCount.toString(), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                    Text("Passed", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

@Composable
private fun CandidateFeed(
    cards: List<JobCard>, loading: Boolean, message: String?,
    availableCount: Int, likedCount: Int, passedCount: Int,
    onRefresh: () -> Unit, onNavigateToProfile: () -> Unit, onTabSelect: (String) -> Unit,
    onReport: (JobCard, String) -> Unit, onSwipe: (JobCard, String) -> Unit
) {
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(bottom = 6.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Opportunity Feed", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
            TextButton(onClick = onRefresh) {
                Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(4.dp))
                Text("Refresh")
            }
        }

        if (message?.contains("incomplete", ignoreCase = true) != true) {
            CandidateActivityDashboard(availableCount = availableCount, likedCount = likedCount, passedCount = passedCount, onTabSelect = onTabSelect)
        }

        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth().padding(bottom = 8.dp), color = BlueAccent)

        if (message?.contains("incomplete", ignoreCase = true) == true) {
            ProfileIncompleteNotice(onNavigateToProfile)
        } else if (cards.isEmpty()) {
            Notice(message ?: "No job opportunities available right now. Tap Refresh after new postings are published.")
        } else {
            val card = cards.first()
            val nextCard = cards.getOrNull(1)
            var reportOpen by remember(card.id) { mutableStateOf(false) }
            var reason by remember(card.id) { mutableStateOf("") }

            if (reportOpen) {
                AlertDialog(
                    onDismissRequest = { reportOpen = false },
                    title = { Text("Report Job Posting") },
                    text = {
                        OutlinedTextField(
                            value = reason, onValueChange = { reason = it },
                            label = { Text("Reason for reporting") },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp)
                        )
                    },
                    confirmButton = {
                        Button(
                            enabled = reason.isNotBlank() && reason.length <= 500,
                            onClick = { onReport(card, reason.trim()); reportOpen = false; reason = "" }
                        ) { Text("Submit Report") }
                    },
                    dismissButton = {
                        TextButton(onClick = { reportOpen = false }) { Text("Cancel") }
                    }
                )
            }

            Box(
                Modifier.fillMaxWidth().weight(1f),
                contentAlignment = Alignment.Center
            ) {
                // Background Stacked Card Preview (if available)
                if (nextCard != null) {
                    Card(
                        Modifier
                            .fillMaxWidth()
                            .heightIn(min = 450.dp, max = 560.dp)
                            .padding(horizontal = 12.dp, vertical = 8.dp)
                            .graphicsLayer {
                                scaleX = 0.95f
                                scaleY = 0.95f
                                translationY = 24f
                            },
                        shape = RoundedCornerShape(24.dp),
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                    ) {
                        Box(Modifier.fillMaxSize().background(Color(0xFFF1F5F9)), contentAlignment = Alignment.Center) {
                            Text(nextCard.title, style = MaterialTheme.typography.titleMedium, color = Color.Gray, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                // Active Swipeable Card with Tinder Gestures
                val offsetX = remember(card.id) { androidx.compose.animation.core.Animatable(0f) }
                val offsetY = remember(card.id) { androidx.compose.animation.core.Animatable(0f) }
                val rotation = remember(card.id) { androidx.compose.animation.core.Animatable(0f) }
                var isAnimatingOut by remember(card.id) { mutableStateOf(false) }

                fun triggerSwipe(action: String, targetX: Float) {
                    if (isAnimatingOut) return
                    isAnimatingOut = true
                    scope.launch {
                        kotlinx.coroutines.joinAll(
                            launch { offsetX.animateTo(targetX, androidx.compose.animation.core.tween(300)) },
                            launch { rotation.animateTo(if (targetX > 0) 25f else -25f, androidx.compose.animation.core.tween(300)) }
                        )
                        onSwipe(card, action)
                    }
                }

                Card(
                    Modifier
                        .fillMaxWidth()
                        .heightIn(min = 450.dp, max = 560.dp)
                        .padding(horizontal = 4.dp, vertical = 4.dp)
                        .offset { androidx.compose.ui.unit.IntOffset(offsetX.value.toInt(), offsetY.value.toInt()) }
                        .graphicsLayer {
                            rotationZ = rotation.value
                        }
                        .pointerInput(card.id) {
                            if (!isAnimatingOut) {
                                detectDragGestures(
                                    onDragEnd = {
                                        scope.launch {
                                            val currentX = offsetX.value
                                            val threshold = 200f
                                            if (currentX > threshold) {
                                                triggerSwipe("LIKE", 1200f)
                                            } else if (currentX < -threshold) {
                                                triggerSwipe("PASS", -1200f)
                                            } else {
                                                kotlinx.coroutines.joinAll(
                                                    launch { offsetX.animateTo(0f, androidx.compose.animation.core.spring(dampingRatio = 0.8f, stiffness = 400f)) },
                                                    launch { offsetY.animateTo(0f, androidx.compose.animation.core.spring(dampingRatio = 0.8f, stiffness = 400f)) },
                                                    launch { rotation.animateTo(0f, androidx.compose.animation.core.spring(dampingRatio = 0.8f, stiffness = 400f)) }
                                                )
                                            }
                                        }
                                    },
                                    onDrag = { change, dragAmount ->
                                        change.consume()
                                        scope.launch {
                                            offsetX.snapTo(offsetX.value + dragAmount.x)
                                            offsetY.snapTo(offsetY.value + dragAmount.y)
                                            rotation.snapTo((offsetX.value / 25f).coerceIn(-20f, 20f))
                                        }
                                    }
                                )
                            }
                        },
                    shape = RoundedCornerShape(24.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
                ) {
                    Box(Modifier.fillMaxSize()) {
                        Column(Modifier.fillMaxSize()) {
                            // Header Banner
                            Box(
                                Modifier.fillMaxWidth()
                                    .background(Brush.horizontalGradient(listOf(NavyDark, BlueAccent)))
                                    .padding(20.dp)
                            ) {
                                Column {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Surface(
                                            shape = CircleShape,
                                            color = Color.White.copy(alpha = 0.2f),
                                            modifier = Modifier.size(36.dp)
                                        ) {
                                            Box(contentAlignment = Alignment.Center) {
                                                Text(card.companyName.take(1).uppercase(), color = Color.White, fontWeight = FontWeight.Bold)
                                            }
                                        }
                                        Spacer(Modifier.width(10.dp))
                                        Column {
                                            Text(card.companyName, color = Color.White, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                            Text(card.sector, color = Color.White.copy(alpha = 0.8f), style = MaterialTheme.typography.bodySmall)
                                        }
                                        Spacer(Modifier.weight(1f))
                                        card.matchScore?.let { score ->
                                            Surface(shape = RoundedCornerShape(12.dp), color = TealAccent) {
                                                Text("$score% Match", Modifier.padding(horizontal = 8.dp, vertical = 4.dp), color = Color.White, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                                            }
                                        }
                                    }

                                    Spacer(Modifier.height(14.dp))
                                    Text(card.title, color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold)
                                }
                            }

                            // Card Detail Content
                            Column(
                                Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(20.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                // Badges Row
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    if (card.location.isNotBlank()) {
                                        Surface(shape = RoundedCornerShape(8.dp), color = SurfaceBg) {
                                            Row(Modifier.padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                                                Icon(Icons.Default.LocationOn, contentDescription = null, modifier = Modifier.size(14.dp), tint = BlueAccent)
                                                Spacer(Modifier.width(4.dp))
                                                Text(card.location, style = MaterialTheme.typography.bodySmall, color = NavyDark)
                                            }
                                        }
                                    }
                                    if (card.contractType.isNotBlank()) {
                                        Surface(shape = RoundedCornerShape(8.dp), color = SurfaceBg) {
                                            Row(Modifier.padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                                                Icon(Icons.Default.Work, contentDescription = null, modifier = Modifier.size(14.dp), tint = PurpleAccent)
                                                Spacer(Modifier.width(4.dp))
                                                Text(card.contractType, style = MaterialTheme.typography.bodySmall, color = NavyDark)
                                            }
                                        }
                                    }
                                    card.salaryRange?.let { sal ->
                                        Surface(shape = RoundedCornerShape(8.dp), color = SurfaceBg) {
                                            Row(Modifier.padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                                                Icon(Icons.Default.Payments, contentDescription = null, modifier = Modifier.size(14.dp), tint = EmeraldSuccess)
                                                Spacer(Modifier.width(4.dp))
                                                Text(sal, style = MaterialTheme.typography.bodySmall, color = NavyDark)
                                            }
                                        }
                                    }
                                }

                                HorizontalDivider(color = SurfaceBg)

                                Text("About the Role", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                                Text(
                                    card.description,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 3,
                                    overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                                )

                                if (card.tags.isNotEmpty()) {
                                    Spacer(Modifier.height(4.dp))
                                    Text("Required Skills", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold, color = NavyDark)
                                    val visibleTags = card.tags.take(3)
                                    val remainingCount = card.tags.size - visibleTags.size
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                        visibleTags.forEach { tag ->
                                            Surface(shape = RoundedCornerShape(8.dp), color = Color(0xFFEFF6FF), border = BorderStroke(1.dp, Color(0xFFBFDBFE))) {
                                                Text(tag, Modifier.padding(horizontal = 8.dp, vertical = 4.dp), style = MaterialTheme.typography.labelSmall, color = BlueAccent)
                                            }
                                        }
                                        if (remainingCount > 0) {
                                            Surface(shape = RoundedCornerShape(8.dp), color = SurfaceBg, border = BorderStroke(1.dp, Color(0xFFCBD5E1))) {
                                                Text("+$remainingCount more", Modifier.padding(horizontal = 8.dp, vertical = 4.dp), style = MaterialTheme.typography.labelSmall, color = NavyDark)
                                            }
                                        }
                                    }
                                }

                                card.perks?.let { perk ->
                                    Spacer(Modifier.height(4.dp))
                                    Text("Perks & Benefits", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold, color = NavyDark)
                                    Text(perk, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }

                                Spacer(Modifier.height(8.dp))
                                TextButton(onClick = { reportOpen = true }, modifier = Modifier.align(Alignment.End)) {
                                    Icon(Icons.Default.Flag, contentDescription = null, modifier = Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                                    Spacer(Modifier.width(4.dp))
                                    Text("Report posting", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }

                            // Bottom Swipe Action Bar
                            Row(
                                Modifier.fillMaxWidth().padding(16.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                OutlinedButton(
                                    onClick = { triggerSwipe("PASS", -1200f) },
                                    modifier = Modifier.weight(1f).height(48.dp),
                                    enabled = !loading && !isAnimatingOut,
                                    shape = RoundedCornerShape(14.dp),
                                    border = BorderStroke(1.5.dp, RoseDestructive),
                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = RoseDestructive)
                                ) {
                                    Icon(Icons.Default.Close, contentDescription = null)
                                    Spacer(Modifier.width(6.dp))
                                    Text("Pass", fontWeight = FontWeight.Bold)
                                }

                                Button(
                                    onClick = { triggerSwipe("LIKE", 1200f) },
                                    modifier = Modifier.weight(1f).height(48.dp),
                                    enabled = !loading && !isAnimatingOut,
                                    shape = RoundedCornerShape(14.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldSuccess)
                                ) {
                                    Icon(Icons.Default.Favorite, contentDescription = null)
                                    Spacer(Modifier.width(6.dp))
                                    Text("Like", fontWeight = FontWeight.Bold)
                                }
                            }
                        }

                        // Swipe Feedback Overlays (LIKE / PASS stamps)
                        val dragFraction = (offsetX.value / 250f).coerceIn(-1f, 1f)
                        if (dragFraction > 0.05f) {
                            Box(
                                Modifier
                                    .padding(24.dp)
                                    .align(Alignment.TopStart)
                                    .background(EmeraldSuccess.copy(alpha = dragFraction.coerceAtLeast(0.2f)), RoundedCornerShape(12.dp))
                                    .padding(horizontal = 16.dp, vertical = 8.dp)
                            ) {
                                Text("LIKE", color = EmeraldSuccess, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold)
                            }
                        } else if (dragFraction < -0.05f) {
                            Box(
                                Modifier
                                    .padding(24.dp)
                                    .align(Alignment.TopEnd)
                                    .background(RoseDestructive.copy(alpha = (-dragFraction).coerceAtLeast(0.2f)), RoundedCornerShape(12.dp))
                                    .padding(horizontal = 16.dp, vertical = 8.dp)
                            ) {
                                Text("PASS", color = RoseDestructive, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun CandidateProfileScreen(api: ApiClient, token: String?, onError: (Throwable) -> Unit, onSaved: () -> Unit) {
    var displayName by remember { mutableStateOf("") }
    var desiredRoles by remember { mutableStateOf("") }
    var skills by remember { mutableStateOf("") }
    var education by remember { mutableStateOf("None") }
    var experience by remember { mutableStateOf("0") }
    var locations by remember { mutableStateOf("") }
    var contract by remember { mutableStateOf("Full-time") }
    var status by remember { mutableStateOf("Loading profile…") }
    var saving by remember { mutableStateOf(false) }
    var completed by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf(false) }
    var profileLoading by remember { mutableStateOf(true) }
    var profileError by remember { mutableStateOf<String?>(null) }
    var cvAvailable by remember { mutableStateOf(false) }
    var cvSizeBytes by remember { mutableStateOf<Int?>(null) }
    var cvFileBytes by remember { mutableStateOf<ByteArray?>(null) }
    var cvFileName by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val context = LocalContext.current

    val contractOptions = listOf("Full-time", "Part-time", "Internship", "Temporary", "Freelance")
    val educationOptions = listOf("None", "Secondary", "Vocational", "Bachelor", "Master", "Doctorate")

    val pickCv = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            scope.launch {
                try {
                    val bytes = withContext(Dispatchers.IO) {
                        context.contentResolver.openInputStream(uri)?.use { input ->
                            val out = java.io.ByteArrayOutputStream()
                            val buffer = ByteArray(8192)
                            while (true) {
                                val n = input.read(buffer); if (n < 0) break
                                require(out.size() + n <= 5 * 1024 * 1024) { "CV document exceeds 5 MB size limit." }
                                out.write(buffer, 0, n)
                            }; out.toByteArray()
                        } ?: error("Cannot read selected file.")
                    }
                    require(bytes.size >= 5 && String(bytes, 0, 5, Charsets.US_ASCII) == "%PDF-") { "Please select a valid PDF document." }
                    cvFileBytes = bytes
                    cvFileName = "Master_CV.pdf (${bytes.size} bytes)"
                    status = "CV attached. Click 'Save Profile Changes' to persist."
                } catch (e: Exception) { status = e.message ?: "Could not read CV document." }
            }
        }
    }

    LaunchedEffect(token) {
        profileLoading = true
        profileError = null
        try {
            val p = api.get<CandidateProfileResponse>("candidate/profile", token).profile
            displayName = p.displayName
            desiredRoles = p.desiredRoles
            skills = p.skills.joinToString(", ")
            education = p.educationLevel.ifBlank { "None" }
            experience = p.experienceYears
            locations = p.preferredLocations
            contract = p.contractType.ifBlank { "Full-time" }
            cvAvailable = p.cvAvailable
            cvSizeBytes = p.cvSizeBytes
            completed = p.educationLevel.isNotBlank() && !p.educationLevel.equals("None", ignoreCase = true) && p.cvAvailable
            status = if (completed) "" else "Complete your profile and upload your master CV."
        } catch (t: Throwable) {
            profileError = t.message ?: "Unable to load profile."
            status = t.message ?: "Profile not available yet."
        } finally {
            profileLoading = false
        }
    }

    if (profileLoading) {
        Box(
            Modifier.fillMaxSize().padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                CircularProgressIndicator(color = BlueAccent)
                Text("Retrieving candidate profile…", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        return
    }

    if (profileError != null && !completed) {
        Box(
            Modifier.fillMaxSize().padding(20.dp),
            contentAlignment = Alignment.Center
        ) {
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
                    Icon(Icons.Default.Info, contentDescription = null, tint = RoseDestructive, modifier = Modifier.size(36.dp))
                    Text("Error Loading Profile", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                    Text(profileError!!, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                    Button(
                        onClick = {
                            scope.launch {
                                profileLoading = true
                                profileError = null
                                try {
                                    val p = api.get<CandidateProfileResponse>("candidate/profile", token).profile
                                    displayName = p.displayName
                                    desiredRoles = p.desiredRoles
                                    skills = p.skills.joinToString(", ")
                                    education = p.educationLevel.ifBlank { "None" }
                                    experience = p.experienceYears
                                    locations = p.preferredLocations
                                    contract = p.contractType.ifBlank { "Full-time" }
                                    cvAvailable = p.cvAvailable
                                    cvSizeBytes = p.cvSizeBytes
                                    completed = p.educationLevel.isNotBlank() && !p.educationLevel.equals("None", ignoreCase = true) && p.cvAvailable
                                } catch (e: Exception) {
                                    profileError = e.message ?: "Error loading profile"
                                } finally {
                                    profileLoading = false
                                }
                            }
                        },
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
                    ) { Text("Retry") }
                }
            }
        }
        return
    }

    if (completed && !editing) {
        LazyColumn(
            verticalArrangement = Arrangement.spacedBy(14.dp),
            modifier = Modifier.fillMaxSize()
        ) {
            // Prominent Header
            item {
                Row(
                    Modifier.fillMaxWidth().padding(bottom = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text("Candidate Profile", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold, color = NavyDark)
                        Text("Your verified profile background & application CV", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    OutlinedButton(
                        onClick = { editing = true },
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(Icons.Default.Edit, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Edit Profile", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }

            // Section 1: Personal Information
            item {
                Card(
                    shape = RoundedCornerShape(20.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                ) {
                    Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Surface(shape = CircleShape, color = Color(0xFFEFF6FF), modifier = Modifier.size(44.dp)) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(Icons.Default.Person, contentDescription = null, tint = BlueAccent, modifier = Modifier.size(24.dp))
                                }
                            }
                            Spacer(Modifier.width(12.dp))
                            Column {
                                Text(displayName, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = NavyDark)
                                Surface(shape = RoundedCornerShape(8.dp), color = Color(0xFFDCFCE7)) {
                                    Text("Profile Complete · CV Uploaded", Modifier.padding(horizontal = 8.dp, vertical = 2.dp), style = MaterialTheme.typography.labelSmall, color = EmeraldSuccess, fontWeight = FontWeight.Bold)
                                }
                            }
                        }

                        HorizontalDivider(color = SurfaceBg)

                        Text("Personal Information", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = NavyDark)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.LocationOn, contentDescription = null, tint = BlueAccent, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Preferred Locations: ${locations.ifBlank { "Not specified" }}", style = MaterialTheme.typography.bodyMedium, color = NavyDark)
                        }
                    }
                }
            }

            // Section 2: Professional Background
            item {
                Card(
                    shape = RoundedCornerShape(20.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                ) {
                    Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Work, contentDescription = null, tint = BlueAccent, modifier = Modifier.size(20.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Professional Information", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                        }

                        HorizontalDivider(color = SurfaceBg)

                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text("Desired Roles: ", fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium, color = NavyDark)
                                Text(desiredRoles.ifBlank { "Not specified" }, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text("Education Level: ", fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium, color = NavyDark)
                                Text(education, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text("Experience: ", fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium, color = NavyDark)
                                Text("$experience years", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text("Employment Type: ", fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium, color = NavyDark)
                                Text(contract, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                }
            }

            // Section 3: Skills
            item {
                Card(
                    shape = RoundedCornerShape(20.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                ) {
                    Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Star, contentDescription = null, tint = TealAccent, modifier = Modifier.size(20.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Skills & Competencies", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                        }

                        HorizontalDivider(color = SurfaceBg)

                        val skillList = skills.split(",").map { it.trim() }.filter { it.isNotEmpty() }
                        if (skillList.isEmpty()) {
                            Text("No skills specified.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        } else {
                            @OptIn(ExperimentalLayoutApi::class)
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                skillList.forEach { skill ->
                                    Surface(
                                        shape = RoundedCornerShape(10.dp),
                                        color = Color(0xFFEFF6FF),
                                        border = BorderStroke(1.dp, Color(0xFFBFDBFE))
                                    ) {
                                        Text(
                                            skill,
                                            Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            color = BlueAccent
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Section 4: Curriculum Vitae
            item {
                Card(
                    shape = RoundedCornerShape(20.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                ) {
                    Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Description, contentDescription = null, tint = BlueAccent, modifier = Modifier.size(20.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Curriculum Vitae", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                        }

                        HorizontalDivider(color = SurfaceBg)

                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = Color(0xFFEFF6FF),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.PictureAsPdf, contentDescription = null, tint = BlueAccent, modifier = Modifier.size(24.dp))
                                Spacer(Modifier.width(10.dp))
                                Column(Modifier.weight(1f)) {
                                    Text("Master_CV.pdf", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                                    val sizeLabel = cvSizeBytes?.let { bytes ->
                                        val kb = (bytes / 1024.0)
                                        if (kb >= 1024) " · %.1f MB".format(kb / 1024.0) else " · %.0f KB".format(kb.coerceAtLeast(1.0))
                                    }.orEmpty()
                                    Text("Verified & active for automated job matching$sizeLabel", style = MaterialTheme.typography.labelSmall, color = EmeraldSuccess)
                                }
                            }
                        }
                    }
                }
            }

            // Bottom Edit Button
            item {
                Button(
                    onClick = { editing = true },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
                ) {
                    Icon(Icons.Default.Edit, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Edit Profile Details", fontWeight = FontWeight.Bold)
                }
            }
        }
        return
    }
    LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Text("Candidate Background Profile", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = NavyDark)
            Text("Information provided here optimizes your automated job-matching recommendations.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }

        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Basic Information", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                    OutlinedTextField(displayName, { displayName = it }, Modifier.fillMaxWidth(), label = { Text("Display Name") }, shape = RoundedCornerShape(10.dp))
                    OutlinedTextField(desiredRoles, { desiredRoles = it }, Modifier.fillMaxWidth(), label = { Text("Desired Roles (e.g. Software Engineer)") }, shape = RoundedCornerShape(10.dp))
                    OutlinedTextField(skills, { skills = it }, Modifier.fillMaxWidth(), label = { Text("Skills (comma-separated, e.g. Kotlin, Compose)") }, shape = RoundedCornerShape(10.dp))
                }
            }
        }

        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Experience & Preferences", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                    DropdownSelector("Education Level", education, educationOptions) { education = it }
                    OutlinedTextField(experience, { experience = it }, Modifier.fillMaxWidth(), label = { Text("Years of Experience (0 to 60)") }, shape = RoundedCornerShape(10.dp))
                    OutlinedTextField(locations, { locations = it }, Modifier.fillMaxWidth(), label = { Text("Preferred Locations (e.g. Berlin, Remote)") }, shape = RoundedCornerShape(10.dp))
                    DropdownSelector("Employment Type", contract, contractOptions) { contract = it }
                }
            }
        }

        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Curriculum Vitae (CV) Management", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = NavyDark)
                    Text("Attach your master PDF resume for job applications.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

                    if (cvFileBytes != null) {
                        Surface(shape = RoundedCornerShape(10.dp), color = Color(0xFFEFF6FF), modifier = Modifier.fillMaxWidth()) {
                            Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Description, contentDescription = null, tint = BlueAccent)
                                Spacer(Modifier.width(8.dp))
                                Text(cvFileName, style = MaterialTheme.typography.bodyMedium, color = NavyDark, modifier = Modifier.weight(1f))
                                TextButton(onClick = { cvFileBytes = null; cvFileName = "" }) { Text("Remove") }
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = { pickCv.launch(arrayOf("application/pdf")) },
                        modifier = Modifier.fillMaxWidth().height(44.dp),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Icon(Icons.Default.UploadFile, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(if (cvFileBytes == null) "Upload Master PDF CV (Max 5 MB)" else "Replace Attached CV")
                    }
                }
            }
        }

        item {
            if (status.isNotBlank()) Text(status, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }

        item {
            Button(
                enabled = !saving,
                onClick = {
                    saving = true
                    scope.launch {
                        try {
                            cvFileBytes?.let { pdf ->
                                api.applyWithCv("candidate/cv", "Master CV", pdf, token!!)
                            }
                            val res = api.put<CandidateProfileResponse>("candidate/profile", CandidateProfileInput(
                                displayName = displayName.trim(),
                                desiredRoles = desiredRoles.trim(),
                                skills = skills.split(",").mapNotNull { it.trim().takeIf { s -> s.isNotEmpty() } },
                                educationLevel = education.trim(),
                                experienceYears = experience.trim(),
                                preferredLocations = locations.trim(),
                                contractType = contract.trim()
                            ), token!!)
                            displayName = res.profile.displayName
                            desiredRoles = res.profile.desiredRoles
                            skills = res.profile.skills.joinToString(", ")
                            education = res.profile.educationLevel
                            experience = res.profile.experienceYears
                            locations = res.profile.preferredLocations
                            contract = res.profile.contractType.ifBlank { "Full-time" }
                            cvAvailable = res.profile.cvAvailable
                            cvSizeBytes = res.profile.cvSizeBytes
                            completed = res.profile.educationLevel.isNotBlank() && !res.profile.educationLevel.equals("None", ignoreCase = true) && res.profile.cvAvailable
                            status = if (completed) "Profile completed successfully. You can now discover jobs." else "Profile saved. Complete the remaining requirements."
                            if (completed) editing = false
                            onSaved()
                            cvFileBytes = null
                            cvFileName = ""
                        } catch (t: Throwable) { onError(t); status = t.message ?: "Save failed." }
                        finally { saving = false }
                    }
                },
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = BlueAccent)
            ) {
                if (saving) CircularProgressIndicator(modifier = Modifier.size(20.dp), color = Color.White)
                else Text("Save Profile Changes", fontWeight = FontWeight.Bold)
            }
            if (completed && editing) {
                Spacer(Modifier.height(8.dp))
                OutlinedButton(
                    enabled = !saving,
                    onClick = { editing = false; cvFileBytes = null; cvFileName = ""; status = "" },
                    modifier = Modifier.fillMaxWidth().height(44.dp),
                    shape = RoundedCornerShape(12.dp)
                ) { Text("Cancel") }
            }
        }
    }
}

@Composable
private fun Notice(text: String) {
    Box(Modifier.fillMaxSize().padding(16.dp), contentAlignment = Alignment.Center) {
        Card(shape = RoundedCornerShape(24.dp), colors = CardDefaults.cardColors(containerColor = Color.White), elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)) {
            Column(Modifier.fillMaxWidth().padding(28.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.size(56.dp).clip(CircleShape).background(Color(0xFFEFF6FF)), contentAlignment = Alignment.Center) {
                    Icon(Icons.Default.Search, contentDescription = null, tint = BlueAccent, modifier = Modifier.size(28.dp))
                }
                Spacer(Modifier.height(14.dp))
                Text("No Cards Available", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = NavyDark)
                Spacer(Modifier.height(6.dp))
                Text(text, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}
