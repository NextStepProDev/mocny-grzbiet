package pl.mocnygrzbiet.api.user;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.ResultActions;
import pl.mocnygrzbiet.BaseIntegrationTest;
import pl.mocnygrzbiet.domain.user.User;
import pl.mocnygrzbiet.infrastructure.mail.AuthMailService;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Ending every session means every open tab, at once — not when its access token runs out. Found in
 * manual testing (30.11.2026): after "log out everywhere" in one window, the other kept working for
 * the access token's remaining 15 minutes.
 */
class SessionRevocationIntegrationTest extends BaseIntegrationTest {

    private static final String EMAIL = "client@mocnygrzbiet.test";
    private static final String PASSWORD = "TestPassword123";

    @MockitoBean private AuthMailService authMail;

    private record Session(String access, String refresh) {}

    private UUID client() {
        User user = new User(EMAIL, "Ala", "Testowa", null);
        user.setPasswordHash(new BCryptPasswordEncoder(12).encode(PASSWORD));
        user.markEmailVerified();
        return userRepository.save(user).getId();
    }

    private Session login(String password) throws Exception {
        String json = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                            {"email":"%s","password":"%s"}""".formatted(EMAIL, password)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return new Session(JsonPath.read(json, "$.accessToken"), JsonPath.read(json, "$.refreshToken"));
    }

    private ResultActions me(Session session) throws Exception {
        return mockMvc.perform(get("/api/user/me").header("Authorization", "Bearer " + session.access()));
    }

    private ResultActions refresh(Session session) throws Exception {
        return mockMvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + session.refresh() + "\"}"));
    }

    @Test
    void shouldEndTheOtherDevicesSessionAtOnceWhenLoggingOutEverywhere() throws Exception {
        client();
        Session laptop = login(PASSWORD);
        Session phone = login(PASSWORD);
        // Puts the person in the JWT filter's cache, the way an open tab does.
        me(phone).andExpect(status().isOk());

        mockMvc.perform(post("/api/user/me/logout-all").header("Authorization", "Bearer " + laptop.access()))
                .andExpect(status().isNoContent());

        me(phone).andExpect(status().isUnauthorized());
        me(laptop).andExpect(status().isUnauthorized());
        refresh(phone).andExpect(status().isUnauthorized());
    }

    @Test
    void shouldLetThePersonLogInAgainAfterLoggingOutEverywhere() throws Exception {
        client();
        Session before = login(PASSWORD);
        mockMvc.perform(post("/api/user/me/logout-all").header("Authorization", "Bearer " + before.access()))
                .andExpect(status().isNoContent());

        Session after = login(PASSWORD);

        me(after).andExpect(status().isOk());
        refresh(after).andExpect(status().isOk());
    }

    @Test
    void shouldEndTheOtherDevicesSessionAtOnceWhenThePasswordChanges() throws Exception {
        client();
        Session attacker = login(PASSWORD);
        Session owner = login(PASSWORD);
        me(attacker).andExpect(status().isOk());

        mockMvc.perform(put("/api/user/me/password").header("Authorization", "Bearer " + owner.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                            {"currentPassword":"%s","newPassword":"AnotherPassword456"}""".formatted(PASSWORD)))
                .andExpect(status().isOk());

        me(attacker).andExpect(status().isUnauthorized());
    }

    @Test
    void shouldEndTheSessionAtOnceWhenTheCoachLogsThePersonOut() throws Exception {
        String admin = adminToken();
        UUID id = client();
        Session phone = login(PASSWORD);
        me(phone).andExpect(status().isOk());

        mockMvc.perform(post("/api/admin/users/" + id + "/logout-all").header("Authorization", "Bearer " + admin))
                .andExpect(status().is2xxSuccessful());

        me(phone).andExpect(status().isUnauthorized());
    }

    @Test
    void shouldKeepAnotherPersonsSessionWhenOneLogsOutEverywhere() throws Exception {
        String other = userToken();
        client();
        Session session = login(PASSWORD);

        mockMvc.perform(post("/api/user/me/logout-all").header("Authorization", "Bearer " + session.access()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/user/me").header("Authorization", "Bearer " + other))
                .andExpect(status().isOk());
    }
}
