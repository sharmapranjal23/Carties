using System.Data;
using Microsoft.Data.Sqlite;
using Npgsql;

namespace NotificationService.Services;

public record NotificationItem(
    string Id,
    string Recipient,
    string Title,
    string Message,
    string Type,
    string? AuctionId,
    bool IsRead,
    DateTime CreatedAt);

public record EmailLogItem(
    string Id,
    string RecipientUsername,
    string Subject,
    string Body,
    string Status,
    DateTime SentAt);

public class NotificationStore
{
    private readonly string _connString;
    private readonly bool _isSqlite;

    public NotificationStore(IConfiguration config, IWebHostEnvironment env)
    {
        var dbProvider = config["DatabaseProvider"] ?? "Sqlite";
        _isSqlite = !string.Equals(dbProvider, "Postgres", StringComparison.OrdinalIgnoreCase);

        if (_isSqlite)
        {
            _connString = config.GetConnectionString("NotificationDbConnection") ?? "Data Source=../../local-data/apexbid_notifications.db";
            var dbFile = new SqliteConnectionStringBuilder(_connString).DataSource;
            var dbDir = Path.GetDirectoryName(Path.GetFullPath(dbFile, env.ContentRootPath));
            if (!string.IsNullOrEmpty(dbDir)) Directory.CreateDirectory(dbDir);
        }
        else
        {
            _connString = config.GetConnectionString("NotificationDbConnection")
                ?? throw new InvalidOperationException("NotificationDbConnection is missing");
        }
    }

    private IDbConnection Open()
    {
        IDbConnection conn = _isSqlite ? new SqliteConnection(_connString) : new NpgsqlConnection(_connString);
        conn.Open();
        return conn;
    }

    public void EnsureCreated()
    {
        using var conn = Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = _isSqlite
            ? """
              PRAGMA journal_mode = WAL;
              CREATE TABLE IF NOT EXISTS notifications (
                  id TEXT PRIMARY KEY,
                  recipient TEXT NOT NULL,
                  title TEXT NOT NULL,
                  message TEXT NOT NULL,
                  type TEXT NOT NULL,
                  auction_id TEXT NULL,
                  is_read INTEGER NOT NULL DEFAULT 0,
                  created_at TEXT NOT NULL
              );
              CREATE TABLE IF NOT EXISTS email_logs (
                  id TEXT PRIMARY KEY,
                  recipient_username TEXT NOT NULL,
                  subject TEXT NOT NULL,
                  body TEXT NOT NULL,
                  status TEXT NOT NULL,
                  sent_at TEXT NOT NULL
              );
              """
            : """
              CREATE TABLE IF NOT EXISTS notifications (
                  id text PRIMARY KEY,
                  recipient text NOT NULL,
                  title text NOT NULL,
                  message text NOT NULL,
                  type text NOT NULL,
                  auction_id text NULL,
                  is_read boolean NOT NULL DEFAULT false,
                  created_at timestamptz NOT NULL
              );
              CREATE TABLE IF NOT EXISTS email_logs (
                  id text PRIMARY KEY,
                  recipient_username text NOT NULL,
                  subject text NOT NULL,
                  body text NOT NULL,
                  status text NOT NULL,
                  sent_at timestamptz NOT NULL
              );
              """;
        cmd.ExecuteNonQuery();
    }

    public void AddNotification(string recipient, string title, string message, string type, string? auctionId = null)
    {
        using var conn = Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO notifications (id, recipient, title, message, type, auction_id, is_read, created_at)
            VALUES (@id, @recipient, @title, @message, @type, @auctionId, @isRead, @createdAt)
            """;
        AddParam(cmd, "@id", Guid.NewGuid().ToString());
        AddParam(cmd, "@recipient", recipient);
        AddParam(cmd, "@title", title);
        AddParam(cmd, "@message", message);
        AddParam(cmd, "@type", type);
        AddParam(cmd, "@auctionId", (object?)auctionId ?? DBNull.Value);
        AddParam(cmd, "@isRead", _isSqlite ? 0 : (object)false);
        AddParam(cmd, "@createdAt", _isSqlite ? DateTime.UtcNow.ToString("o") : (object)DateTime.UtcNow);
        cmd.ExecuteNonQuery();
    }

    public void LogSimulatedEmail(string recipientUsername, string subject, string body)
    {
        using var conn = Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO email_logs (id, recipient_username, subject, body, status, sent_at)
            VALUES (@id, @recipient, @subject, @body, @status, @sentAt)
            """;
        AddParam(cmd, "@id", Guid.NewGuid().ToString());
        AddParam(cmd, "@recipient", recipientUsername);
        AddParam(cmd, "@subject", subject);
        AddParam(cmd, "@body", body);
        AddParam(cmd, "@status", "SimulatedLocal");
        AddParam(cmd, "@sentAt", _isSqlite ? DateTime.UtcNow.ToString("o") : (object)DateTime.UtcNow);
        cmd.ExecuteNonQuery();
    }

    public List<NotificationItem> GetForUser(string username)
    {
        using var conn = Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT id, recipient, title, message, type, auction_id, is_read, created_at
            FROM notifications
            WHERE recipient = @username OR recipient = '*'
            ORDER BY created_at DESC
            LIMIT 50
            """;
        AddParam(cmd, "@username", username);

        var items = new List<NotificationItem>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
        {
            items.Add(new NotificationItem(
                r.GetString(0),
                r.GetString(1),
                r.GetString(2),
                r.GetString(3),
                r.GetString(4),
                r.IsDBNull(5) ? null : r.GetString(5),
                _isSqlite ? r.GetInt32(6) == 1 : r.GetBoolean(6),
                _isSqlite ? DateTime.Parse(r.GetString(7), null, System.Globalization.DateTimeStyles.RoundtripKind) : r.GetDateTime(7)
            ));
        }
        return items;
    }

    public List<EmailLogItem> GetEmailsForUser(string username, bool isAdmin)
    {
        using var conn = Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = isAdmin
            ? "SELECT id, recipient_username, subject, body, status, sent_at FROM email_logs ORDER BY sent_at DESC LIMIT 50"
            : "SELECT id, recipient_username, subject, body, status, sent_at FROM email_logs WHERE recipient_username = @username ORDER BY sent_at DESC LIMIT 30";
        if (!isAdmin) AddParam(cmd, "@username", username);

        var list = new List<EmailLogItem>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
        {
            list.Add(new EmailLogItem(
                r.GetString(0),
                r.GetString(1),
                r.GetString(2),
                r.GetString(3),
                r.GetString(4),
                _isSqlite ? DateTime.Parse(r.GetString(5), null, System.Globalization.DateTimeStyles.RoundtripKind) : r.GetDateTime(5)
            ));
        }
        return list;
    }

    public void MarkRead(string id, string username)
    {
        using var conn = Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE notifications SET is_read = @read WHERE id = @id AND (recipient = @username OR recipient = '*')";
        AddParam(cmd, "@read", _isSqlite ? 1 : (object)true);
        AddParam(cmd, "@id", id);
        AddParam(cmd, "@username", username);
        cmd.ExecuteNonQuery();
    }

    public void MarkAllRead(string username)
    {
        using var conn = Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE notifications SET is_read = @read WHERE recipient = @username OR recipient = '*'";
        AddParam(cmd, "@read", _isSqlite ? 1 : (object)true);
        AddParam(cmd, "@username", username);
        cmd.ExecuteNonQuery();
    }

    private static void AddParam(IDbCommand cmd, string name, object value)
    {
        var p = cmd.CreateParameter();
        p.ParameterName = name;
        p.Value = value;
        cmd.Parameters.Add(p);
    }
}
