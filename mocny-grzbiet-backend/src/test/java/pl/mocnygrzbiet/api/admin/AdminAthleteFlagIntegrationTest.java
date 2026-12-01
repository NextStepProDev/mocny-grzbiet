package pl.mocnygrzbiet.api.admin;

import org.junit.jupiter.api.Test;
import pl.mocnygrzbiet.BaseIntegrationTest;
import pl.mocnygrzbiet.domain.user.User;
import pl.mocnygrzbiet.domain.user.UserRole;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * An admin is never a 1-on-1 client. Manual testing (01.12.2026): the coach flagged his own account
 * and landed on his own roster — he would mail himself about his own plan and be offered as a
 * training partner. Both doors are shut: flagging an admin, and promoting a flagged client.
 */
class AdminAthleteFlagIntegrationTest extends BaseIntegrationTest {

    /** The super-admin from app.admin.email: the only account allowed to promote. */
    private String superAdmin() {
        return createUserAndGetToken("admin@mocnygrzbiet.test", "Kacper", "Trener", UserRole.ADMIN);
    }

    private UUID idOf(String email) {
        return userRepository.findByEmail(email).orElseThrow().getId();
    }

    @Test
    void shouldRefuseToFlagAnAdminAsAClient() throws Exception {
        String admin = superAdmin();
        UUID self = idOf("admin@mocnygrzbiet.test");
        createUserAndGetToken("drugi@mocnygrzbiet.test", "Ewa", "Druga", UserRole.ADMIN);

        mockMvc.perform(post("/api/admin/users/" + self + "/athlete").header("Authorization", "Bearer " + admin))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.message").value("Administrator nie może mieć kalendarza 1:1. Najpierw odbierz mu uprawnienia."));
        mockMvc.perform(post("/api/admin/users/" + idOf("drugi@mocnygrzbiet.test") + "/athlete").header("Authorization", "Bearer " + admin))
            .andExpect(status().isConflict());

        assertFalse(userRepository.findById(self).orElseThrow().isAthlete());
    }

    @Test
    void shouldStillFlagAnOrdinaryUser() throws Exception {
        String admin = superAdmin();
        createUserAndGetToken("ania@mocnygrzbiet.test", "Ania", "Klientka", UserRole.USER);

        mockMvc.perform(post("/api/admin/users/" + idOf("ania@mocnygrzbiet.test") + "/athlete").header("Authorization", "Bearer " + admin))
            .andExpect(status().is2xxSuccessful());

        assertTrue(userRepository.findByEmail("ania@mocnygrzbiet.test").orElseThrow().isAthlete());
    }

    /** An admin flagged before the rule existed must not be stuck with it. */
    @Test
    void shouldLetTheFlagBeClearedFromAnAdminFlaggedBeforeTheRule() throws Exception {
        String admin = superAdmin();
        User self = userRepository.findByEmail("admin@mocnygrzbiet.test").orElseThrow();
        self.setAthlete(true);
        userRepository.saveAndFlush(self);

        mockMvc.perform(delete("/api/admin/users/" + self.getId() + "/athlete").header("Authorization", "Bearer " + admin))
            .andExpect(status().is2xxSuccessful());

        assertFalse(userRepository.findById(self.getId()).orElseThrow().isAthlete());
    }

    @Test
    void shouldRefuseToPromoteAFlaggedClient() throws Exception {
        String admin = superAdmin();
        createUserAndGetToken("ania@mocnygrzbiet.test", "Ania", "Klientka", UserRole.USER);
        User ania = userRepository.findByEmail("ania@mocnygrzbiet.test").orElseThrow();
        ania.setAthlete(true);
        userRepository.saveAndFlush(ania);

        mockMvc.perform(post("/api/admin/users/" + ania.getId() + "/promote").header("Authorization", "Bearer " + admin))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.message").value("Ta osoba ma włączony kalendarz 1:1. Najpierw go wyłącz, potem nadaj uprawnienia."));

        assertFalse(userRepository.findById(ania.getId()).orElseThrow().isAdmin());
    }
}
