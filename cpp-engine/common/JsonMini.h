#pragma once
#include <cctype>
#include <cmath>
#include <iomanip>
#include <map>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

namespace minios::json {

struct Value;
using Object = std::map<std::string, Value>;
using Array = std::vector<Value>;

struct Value {
    enum class Kind { Null, Bool, Number, String, Array, Object };

    Kind kind = Kind::Null;
    bool boolVal = false;
    double numVal = 0.0;
    std::string strVal;
    Array arrVal;
    Object objVal;

    Value() = default;
    Value(std::nullptr_t) : kind(Kind::Null) {}
    Value(bool b) : kind(Kind::Bool), boolVal(b) {}
    Value(int i) : kind(Kind::Number), numVal(static_cast<double>(i)) {}
    Value(long long i) : kind(Kind::Number), numVal(static_cast<double>(i)) {}
    Value(double d) : kind(Kind::Number), numVal(d) {}
    Value(const char* s) : kind(Kind::String), strVal(s ? s : "") {}
    Value(std::string s) : kind(Kind::String), strVal(std::move(s)) {}
    Value(Array a) : kind(Kind::Array), arrVal(std::move(a)) {}
    Value(Object o) : kind(Kind::Object), objVal(std::move(o)) {}

    bool isNull() const { return kind == Kind::Null; }
    bool isBool() const { return kind == Kind::Bool; }
    bool isNumber() const { return kind == Kind::Number; }
    bool isString() const { return kind == Kind::String; }
    bool isArray() const { return kind == Kind::Array; }
    bool isObject() const { return kind == Kind::Object; }

    bool asBool(bool def = false) const {
        return isBool() ? boolVal : def;
    }
    double asDouble(double def = 0.0) const {
        return isNumber() ? numVal : def;
    }
    int asInt(int def = 0) const {
        return isNumber() ? static_cast<int>(std::llround(numVal)) : def;
    }
    std::string asString(const std::string& def = "") const {
        return isString() ? strVal : def;
    }
    const Array& asArray() const {
        static const Array empty;
        return isArray() ? arrVal : empty;
    }
    const Object& asObject() const {
        static const Object empty;
        return isObject() ? objVal : empty;
    }

    const Value& get(const std::string& key) const {
        static const Value nullVal;
        if (!isObject()) return nullVal;
        auto it = objVal.find(key);
        return it == objVal.end() ? nullVal : it->second;
    }

    bool has(const std::string& key) const {
        if (!isObject()) return false;
        return objVal.find(key) != objVal.end();
    }
};

class Parser {
    const std::string& src;
    size_t pos = 0;

    void skipWs() {
        while (pos < src.size() && std::isspace(static_cast<unsigned char>(src[pos]))) {
            ++pos;
        }
    }

    char peek() {
        skipWs();
        if (pos >= src.size()) throw std::runtime_error("Unexpected end of JSON input");
        return src[pos];
    }

    char getChar() {
        if (pos >= src.size()) throw std::runtime_error("Unexpected end of JSON input");
        return src[pos++];
    }

    std::string parseString() {
        if (getChar() != '"') throw std::runtime_error("Expected '\"'");
        std::string out;
        while (pos < src.size()) {
            char c = getChar();
            if (c == '"') return out;
            if (c == '\\') {
                if (pos >= src.size()) throw std::runtime_error("Invalid escape sequence");
                char esc = getChar();
                switch (esc) {
                    case '"': out += '"'; break;
                    case '\\': out += '\\'; break;
                    case '/': out += '/'; break;
                    case 'b': out += '\b'; break;
                    case 'f': out += '\f'; break;
                    case 'n': out += '\n'; break;
                    case 'r': out += '\r'; break;
                    case 't': out += '\t'; break;
                    case 'u': {
                        if (pos + 4 > src.size()) throw std::runtime_error("Invalid unicode escape");
                        unsigned int code = std::stoul(src.substr(pos, 4), nullptr, 16);
                        pos += 4;
                        if (code < 0x80) {
                            out += static_cast<char>(code);
                        } else if (code < 0x800) {
                            out += static_cast<char>(0xC0 | (code >> 6));
                            out += static_cast<char>(0x80 | (code & 0x3F));
                        } else {
                            out += static_cast<char>(0xE0 | (code >> 12));
                            out += static_cast<char>(0x80 | ((code >> 6) & 0x3F));
                            out += static_cast<char>(0x80 | (code & 0x3F));
                        }
                        break;
                    }
                    default: out += esc; break;
                }
            } else {
                out += c;
            }
        }
        throw std::runtime_error("Unterminated JSON string");
    }

    Value parseNumber() {
        size_t start = pos;
        if (src[pos] == '-') ++pos;
        while (pos < src.size() && (std::isdigit(static_cast<unsigned char>(src[pos])) ||
                                    src[pos] == '.' || src[pos] == 'e' || src[pos] == 'E' ||
                                    src[pos] == '+' || src[pos] == '-')) {
            if ((src[pos] == '+' || src[pos] == '-') && pos > start && src[pos - 1] != 'e' && src[pos - 1] != 'E') {
                break;
            }
            ++pos;
        }
        double val = std::stod(src.substr(start, pos - start));
        return Value(val);
    }

public:
    explicit Parser(const std::string& s) : src(s) {}

    Value parse() {
        char c = peek();
        if (c == '{') {
            getChar();
            Object obj;
            if (peek() == '}') {
                getChar();
                return Value(std::move(obj));
            }
            while (true) {
                skipWs();
                std::string key = parseString();
                if (peek() != ':') throw std::runtime_error("Expected ':' in JSON object");
                getChar();
                obj[std::move(key)] = parse();
                char next = peek();
                if (next == '}') {
                    getChar();
                    break;
                }
                if (next != ',') throw std::runtime_error("Expected ',' or '}' in JSON object");
                getChar();
            }
            return Value(std::move(obj));
        }
        if (c == '[') {
            getChar();
            Array arr;
            if (peek() == ']') {
                getChar();
                return Value(std::move(arr));
            }
            while (true) {
                arr.push_back(parse());
                char next = peek();
                if (next == ']') {
                    getChar();
                    break;
                }
                if (next != ',') throw std::runtime_error("Expected ',' or ']' in JSON array");
                getChar();
            }
            return Value(std::move(arr));
        }
        if (c == '"') return Value(parseString());
        if (c == 't' && src.compare(pos, 4, "true") == 0) {
            pos += 4;
            return Value(true);
        }
        if (c == 'f' && src.compare(pos, 5, "false") == 0) {
            pos += 5;
            return Value(false);
        }
        if (c == 'n' && src.compare(pos, 4, "null") == 0) {
            pos += 4;
            return Value(nullptr);
        }
        if (c == '-' || std::isdigit(static_cast<unsigned char>(c))) {
            return parseNumber();
        }
        throw std::runtime_error("Unexpected character in JSON");
    }
};

inline Value parse(const std::string& input) {
    Parser p(input);
    return p.parse();
}

inline std::string escapeString(const std::string& s) {
    std::ostringstream oss;
    for (unsigned char c : s) {
        switch (c) {
            case '"': oss << "\\\""; break;
            case '\\': oss << "\\\\"; break;
            case '\b': oss << "\\b"; break;
            case '\f': oss << "\\f"; break;
            case '\n': oss << "\\n"; break;
            case '\r': oss << "\\r"; break;
            case '\t': oss << "\\t"; break;
            default:
                if (c < 0x20) {
                    oss << "\\u" << std::hex << std::setw(4) << std::setfill('0') << static_cast<int>(c);
                } else {
                    oss << static_cast<char>(c);
                }
        }
    }
    return oss.str();
}

inline std::string stringify(const Value& v) {
    if (v.isNull()) return "null";
    if (v.isBool()) return v.boolVal ? "true" : "false";
    if (v.isNumber()) {
        double d = v.numVal;
        if (std::isnan(d) || std::isinf(d)) return "0";
        double intPart;
        if (std::modf(d, &intPart) == 0.0 && std::abs(d) < 1e15) {
            std::ostringstream oss;
            oss << static_cast<long long>(intPart);
            return oss.str();
        }
        std::ostringstream oss;
        oss << std::fixed << std::setprecision(4) << d;
        std::string s = oss.str();
        s.erase(s.find_last_not_of('0') + 1, std::string::npos);
        if (!s.empty() && s.back() == '.') s.pop_back();
        return s;
    }
    if (v.isString()) return "\"" + escapeString(v.strVal) + "\"";
    if (v.isArray()) {
        std::string out = "[";
        for (size_t i = 0; i < v.arrVal.size(); ++i) {
            if (i > 0) out += ",";
            out += stringify(v.arrVal[i]);
        }
        out += "]";
        return out;
    }
    std::string out = "{";
    bool first = true;
    for (const auto& [k, val] : v.objVal) {
        if (!first) out += ",";
        first = false;
        out += "\"" + escapeString(k) + "\":" + stringify(val);
    }
    out += "}";
    return out;
}

}  // namespace minios::json
