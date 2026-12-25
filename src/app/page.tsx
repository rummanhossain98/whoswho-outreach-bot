<td style={{ ...tdStyle, fontWeight: 600, color: "#0f172a" }}>{r.name}</td>
                          <td style={tdStyle}>{r.position}</td>
                          <td style={{ ...tdStyle, color: "#475569" }}>{r.email || "-"}</td>
                          <td style={{ ...tdStyle, fontFamily: "monospace", color: "#334155" }}>
                            {r.phoneE164 || `Invalid (${r.phoneRaw})`}
                          </td>
                          <td style={tdStyle}>
                            {waLink ? (
                              <a
                                href={waLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => markWaOpened(i)}
                                style={waBtnStyle}
                              >
                                Open WhatsApp
                              </a>
                            ) : (
                              <span style={{ color: "#94a3b8", fontSize: 12 }}>No phone</span>
                            )}
                          </td>
                          <td style={{ ...tdStyle, textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={r.called}
                              onChange={() => toggleCalled(i)}
                            />
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "3px 9px",
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 600,
                                background: isFailed ? "#fef2f2" : isOk ? "#ecfdf5" : "#f1f5f9",
                                color: isFailed ? "#b91c1c" : isOk ? "#047857" : "#475569",
                              }}
                            >
                              {r.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

const cardStyle: React.CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 18,
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.03)",
};

const pillStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  padding: "6px 12px",
  borderRadius: 999,
  background: "#f8fafc",
  color: "#334155",
  border: "1px solid #e2e8f0",
  fontFamily: "monospace",
};

const tabBtnStyle: React.CSSProperties = {
  padding: "7px 14px",
  borderRadius: 10,
  border: "1px solid #e2e8f0",
  background: "#ffffff",
  color: "#334155",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};

const activeTabBtnStyle: React.CSSProperties = {
  ...tabBtnStyle,
  background: "#0f172a",
  color: "#ffffff",
  borderColor: "#0f172a",
};

const labelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  color: "#64748b",
  marginBottom: 6,
};

const uploadBoxStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "9px 12px",
  borderRadius: 10,
  border: "1px dashed #94a3b8",
  background: "#f8fafc",
  color: "#0f172a",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  background: "#f8fafc",
  color: "#0f172a",
  fontSize: 13,
  outline: "none",
};

const primaryBtnStyle: React.CSSProperties = {
  padding: "9px 16px",
  borderRadius: 10,
  border: "none",
  background: "#0f172a",
  color: "#ffffff",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryBtnStyle: React.CSSProperties = {
  padding: "9px 16px",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  background: "#ffffff",
  color: "#0f172a",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
};

const disabledBtnStyle: React.CSSProperties = {
  ...secondaryBtnStyle,
  opacity: 0.45,
  cursor: "not-allowed",
};

const waBtnStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "6px 10px",
  borderRadius: 8,
  background: "#25D366",
  color: "#ffffff",
  textDecoration: "none",
  fontSize: 12,
  fontWeight: 600,
  whiteSpace: "nowrap",
};

const thStyle: React.CSSProperties = {
  padding: "10px 12px",
  fontWeight: 600,
  fontSize: 12,
};

const tdStyle: React.CSSProperties = {
  padding: "10px 12px",
  verticalAlign: "middle",
};
