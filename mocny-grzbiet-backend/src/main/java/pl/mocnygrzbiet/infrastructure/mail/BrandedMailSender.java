package pl.mocnygrzbiet.infrastructure.mail;

import org.springframework.stereotype.Component;
import pl.mocnygrzbiet.config.AppConfig;
import pl.mocnygrzbiet.infrastructure.i18n.MessageService;

import java.util.Locale;

/**
 * Shared branding and email sending (black and white), and the only copy of the outer HTML.
 * <p>
 * Every mail service renders through here: account mail ({@link AuthMailService}) and the coach's own
 * messages ({@link AdminUserMailService}). One skeleton, so restyling is one edit and no class of
 * emails can quietly look different.
 * <p>
 * The header carries the round logo beside the brand name. The logo is not fetched from the site: mail
 * clients block remote images by default (and a dev server's localhost is unreachable from a mailbox),
 * so {@link MailDispatcher} attaches it to the message as an inline part, {@code cid:} {@link #LOGO_CID},
 * which clients show straight away. The name stays TEXT beside it, so a client that shows no images
 * at all still shows the brand. It asks
 * for the site's poster face (Anton) and falls back to Impact, then Arial Black: most clients load
 * no web fonts, Impact is the condensed heavy face most desktops have, and Arial Black keeps the
 * name heavy where Impact is missing. Colours are the LIGHTER end of the site's graphite (Mateusz,
 * 01.12.2026: the darkest shades read as one black slab): page #2a2a2a, header #212121, card #383838.
 * Content colours are chosen against that card — a rule or border in #383838 vanishes on it.
 * <p>
 * Sending delegates to {@link MailDispatcher}, so every email gets the same retrying on transient SMTP
 * failures.
 */
@Component
public class BrandedMailSender {

    static final String BRAND_NAME = "Mocny Grzbiet";
    /** Content-ID of the logo; a message whose HTML points at it gets {@link #LOGO_RESOURCE} attached. */
    static final String LOGO_CID = "mg-logo";
    /** White on transparent, 96 px for a 48 px slot (sharp on high-density screens), rendered from logo.svg. */
    static final String LOGO_RESOURCE = "mail/logo.png";

    private final MailDispatcher mailDispatcher;
    private final AppConfig appConfig;
    private final MessageService msg;

    public BrandedMailSender(MailDispatcher mailDispatcher, AppConfig appConfig, MessageService msg) {
        this.mailDispatcher = mailDispatcher;
        this.appConfig = appConfig;
        this.msg = msg;
    }

    public String siteUrl() {
        return appConfig.getSiteUrl();
    }

    /**
     * By default skips the sign-off if the content already has a warm closing („Do zobaczenia")
     * or its own sign-off („Pozdrawiam"), to avoid duplicating courtesy phrases.
     */
    public String template(String content) {
        String lower = content.toLowerCase(Locale.ROOT);
        boolean signOff = !lower.contains("do zobaczenia") && !lower.contains("pozdrawiam");
        return template(content, signOff);
    }

    /**
     * @param signOff whether to add the „Pozdrawiam, Mocny Grzbiet" sign-off. Skipped for emails that
     *                already end with a warm closing („Do zobaczenia!") or have their own sign-off.
     */
    public String template(String content, boolean signOff) {
        String siteUrl = appConfig.getSiteUrl();
        // Joined into the content rather than given its own slot: an empty slot would still emit its
        // line of indentation, and a mail without a sign-off should render byte-for-byte as it always did.
        String body = signOff
                ? content + "\n            "
                        + "<p style=\"font-size: 15px; line-height: 1.6; margin: 24px 0 0;\">%s<br/><strong>%s</strong></p>"
                                .formatted(msg.get("email.regards"), BRAND_NAME)
                : content;
        return """
            <html>
            <body style="font-family: Arial, sans-serif; background-color: #2a2a2a; color: #e3e3e3; padding: 20px; margin: 0;">
                <div style="max-width: 600px; margin: 0 auto; background-color: #383838; border-radius: 16px; overflow: hidden;">
                    <div style="background-color: #212121; padding: 24px 30px; border-bottom: 1px solid #555555;">
                        <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin: 0 auto;">
                            <tr>
                                <td style="vertical-align: middle; padding-right: 14px;"><a href="%s"><img src="cid:%s" width="48" height="48" alt="" style="display: block; border: 0;" /></a></td>
                                <td style="vertical-align: middle;"><a href="%s" style="color: #ffffff; text-decoration: none; font-family: Anton, Impact, 'Arial Black', sans-serif; font-size: 28px; font-weight: normal; letter-spacing: 4px; text-transform: uppercase;">%s</a></td>
                            </tr>
                        </table>
                    </div>
                    <div style="padding: 30px;">
                        %s
                        <hr style="border: none; border-top: 1px solid #555555; margin: 24px 0 16px;" />
                        <p style="font-size: 12px; color: #d4d4d4; text-align: center; margin: 4px 0;">
                            <a href="%s" style="color: #ffffff; text-decoration: underline;">%s</a>
                        </p>
                        <p style="font-size: 12px; color: #d4d4d4; text-align: center; margin: 4px 0;">%s</p>
                    </div>
                </div>
            </body>
            </html>
            """.formatted(siteUrl, LOGO_CID, siteUrl, BRAND_NAME, body,
                    siteUrl, msg.get("email.footer.visit"), msg.get("email.footer"));
    }

    public void send(String to, String subject, String htmlBody) {
        mailDispatcher.sendHtml(to, subject, htmlBody);
    }

    /**
     * A bulk send: the same message, plus the headers that let the mailbox offer its own unsubscribe button
     * (see {@link MailDispatcher#sendBulkHtml}). Reserved for mail the recipient can actually opt out of.
     */
    public void sendBulk(String to, String subject, String htmlBody, String unsubscribeUrl) {
        mailDispatcher.sendBulkHtml(to, subject, htmlBody, unsubscribeUrl);
    }
}
