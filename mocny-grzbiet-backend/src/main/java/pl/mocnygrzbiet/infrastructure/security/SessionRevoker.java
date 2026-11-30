package pl.mocnygrzbiet.infrastructure.security;

import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import pl.mocnygrzbiet.domain.auth.AuthTokenRepository;
import pl.mocnygrzbiet.domain.auth.TokenType;
import pl.mocnygrzbiet.domain.user.User;
import pl.mocnygrzbiet.domain.user.UserRepository;

/**
 * Ends every session of one person, on every device, at once. Deleting the refresh tokens alone left
 * each open tab working until its access token ran out (up to 15 minutes), so "log out everywhere"
 * looked broken and a stolen session outlived the password change meant to stop it. Bumping the
 * session version kills the access tokens too: the JWT filter refuses any token issued under an
 * older number on the very next request.
 *
 * <p>The caller's own session dies with the rest, so a token minted afterwards (the password reset
 * response) must be generated after this call.
 */
@Component
public class SessionRevoker {

    private final UserRepository userRepository;
    private final AuthTokenRepository authTokenRepository;
    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SessionRevoker(UserRepository userRepository, AuthTokenRepository authTokenRepository,
                          JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.userRepository = userRepository;
        this.authTokenRepository = authTokenRepository;
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    public void revokeAll(User user) {
        user.bumpSessionVersion();
        userRepository.save(user);
        authTokenRepository.deleteByUserIdAndTokenType(user.getId(), TokenType.REFRESH_TOKEN);
        jwtAuthenticationFilter.evictUser(user.getId());
        // Evicting only now is not enough: a request in flight could reload the old row before the
        // commit and cache it for another minute. Evict again once the new version is visible.
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    jwtAuthenticationFilter.evictUser(user.getId());
                }
            });
        }
    }
}
