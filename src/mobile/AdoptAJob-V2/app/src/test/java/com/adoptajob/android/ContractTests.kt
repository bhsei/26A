package com.adoptajob.android

import com.adoptajob.android.data.LoginRequest
import com.adoptajob.android.data.RegisterRequest
import com.adoptajob.android.data.SwipeRequest
import com.google.gson.Gson
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ContractTests {
    private val gson = Gson()

    @Test
    fun registrationIncludesRequiredPrivacyAndAgeConsentFields() {
        val json = gson.toJson(RegisterRequest(
            email = "candidate@example.org",
            password = "password123",
            role = "candidate",
            displayName = "Demo Candidate",
            ageConfirmed = true,
            privacyAccepted = true
        ))
        assertTrue(json.contains("\"displayName\":\"Demo Candidate\""))
        assertTrue(json.contains("\"ageConfirmed\":true"))
        assertTrue(json.contains("\"privacyAccepted\":true"))
        assertTrue(json.contains("\"role\":\"candidate\""))
    }

    @Test
    fun loginUsesContractEmailAndPasswordKeys() {
        val json = gson.toJson(LoginRequest("candidate@example.org", "password123"))
        assertEquals("{\"email\":\"candidate@example.org\",\"password\":\"password123\"}", json)
    }

    @Test
    fun swipeUsesCamelCaseCardIdAndUppercaseAction() {
        val json = gson.toJson(SwipeRequest("card_001", "LIKE"))
        assertEquals("{\"cardId\":\"card_001\",\"action\":\"LIKE\"}", json)
    }

    @Test
    fun feedResponseDeserializesActivityCounts() {
        val json = """
            {
              "cards": [
                {
                  "id": "11111111-1111-4111-8111-111111111111",
                  "kind": "JOB",
                  "companyName": "AdoptAJob Systems",
                  "sector": "Software",
                  "title": "Android Engineer",
                  "description": "Build Compose UIs.",
                  "location": "Berlin",
                  "contractType": "Full-time",
                  "tags": ["kotlin", "compose"],
                  "status": "PUBLISHED",
                  "published": true,
                  "createdAt": "2026-12-28T12:00:00.000Z"
                }
              ],
              "activity": {
                "availableCount": 35,
                "likedCount": 4,
                "passedCount": 2
              }
            }
        """.trimIndent()
        val parsed = gson.fromJson(json, com.adoptajob.android.data.FeedResponse::class.java)
        assertEquals(1, parsed.cards.size)
        assertEquals(35, parsed.activity?.availableCount)
        assertEquals(4, parsed.activity?.likedCount)
        assertEquals(2, parsed.activity?.passedCount)
        assertEquals("PUBLISHED", parsed.cards.first().status)
        assertEquals("Full-time", parsed.cards.first().contractType)
    }
}
