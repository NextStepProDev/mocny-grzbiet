package pl.mocnygrzbiet.architecture;

import org.junit.jupiter.api.Test;

import java.nio.file.Path;
import java.util.List;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Every case change names its locale.
 *
 * <p>{@code toLowerCase()} without an argument follows the JVM's default locale. Under a Turkish one
 * {@code "ADMIN@X.PL".toLowerCase()} gives a dotless {@code ı}, so an admin address, a content type or
 * a file extension stops matching the value it was compared with — and nothing fails, the comparison
 * just says "no". Identifiers, addresses and protocol values are compared with {@code Locale.ROOT}.
 */
class CaseLocaleArchTest {

    private static final Pattern BARE_CASE_CHANGE = Pattern.compile("\\.to(Lower|Upper)Case\\(\\s*\\)|String::to(Lower|Upper)Case\\b");

    @Test
    void shouldNameTheLocaleOfEveryCaseChange() {
        List<Path> files = SourceFiles.mainJavaFiles();
        assertFalse(files.isEmpty(), "no sources scanned");

        List<String> offenders = files.stream()
            .filter(path -> BARE_CASE_CHANGE.matcher(SourceFiles.readWithoutComments(path)).find())
            .map(Path::toString)
            .toList();

        assertTrue(offenders.isEmpty(),
            "toLowerCase()/toUpperCase() without a locale (use Locale.ROOT): " + offenders);
    }
}
