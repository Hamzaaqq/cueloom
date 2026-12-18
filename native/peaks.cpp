// Produce a bounded peak envelope without decoding an entire WAV into memory.
#include <algorithm>
#include <array>
#include <charconv>
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

namespace {
using Bytes = std::array<unsigned char, 16>;
using std::runtime_error;

void read(std::ifstream& f, unsigned char* dst, std::size_t n) {
    if (!f.read(reinterpret_cast<char*>(dst), static_cast<std::streamsize>(n)))
        throw runtime_error("truncated WAV chunk");
}

std::uint32_t u16(const unsigned char* p) {
    return p[0] | (std::uint32_t(p[1]) << 8);
}

std::uint32_t u32(const unsigned char* p) {
    return u16(p) | (u16(p + 2) << 16);
}

std::string id(const unsigned char* p) {
    return std::string(reinterpret_cast<const char*>(p), 4);
}

struct Audio {
    std::uint32_t rate = 0;
    std::uint32_t channels = 0;
    std::uint32_t size = 0;
    std::uint64_t offset = 0;
};

Audio index_wav(std::ifstream& f) {
    f.seekg(0, std::ios::end);
    const auto total = f.tellg();
    if (total < 12) throw runtime_error("missing WAV header");
    f.seekg(0);
    Bytes head{};
    read(f, head.data(), 12);
    if (id(head.data()) != "RIFF" || id(head.data() + 8) != "WAVE")
        throw runtime_error("expected RIFF/WAVE");
    const std::uint64_t end = 8ULL + u32(head.data() + 4);
    if (end > static_cast<std::uint64_t>(total)) throw runtime_error("truncated RIFF data");
    Audio a;
    for (std::uint64_t pos = 12; pos < end;) {
        if (end - pos < 8) throw runtime_error("short chunk header");
        f.seekg(static_cast<std::streamoff>(pos));
        read(f, head.data(), 8);
        const auto kind = id(head.data());
        const auto size = u32(head.data() + 4);
        pos += 8;
        const auto next = pos + size + (size & 1U); // odd RIFF chunks include padding
        if (next > end) throw runtime_error("invalid chunk size");
        if (kind == "fmt ") {
            if (size < 16 || a.channels) throw runtime_error("invalid format chunk");
            read(f, head.data(), 16);
            a.channels = u16(head.data() + 2);
            a.rate = u32(head.data() + 4);
            if (u16(head.data()) != 1 || u16(head.data() + 14) != 16 ||
                a.channels < 1 || a.channels > 2 || a.rate < 1000 || a.rate > 384000)
                throw runtime_error("use 16-bit PCM mono or stereo, 1–384 kHz");
            if (u16(head.data() + 12) != 2 * a.channels ||
                u32(head.data() + 8) != a.rate * a.channels * 2)
                throw runtime_error("inconsistent WAV frame layout");
        } else if (kind == "data") {
            if (a.offset) throw runtime_error("multiple data chunks are unsupported");
            a.offset = pos;
            a.size = size;
        }
        pos = next;
    }
    if (!a.channels || !a.size || a.size % (a.channels * 2))
        throw runtime_error("empty, missing or incomplete frames");
    f.seekg(static_cast<std::streamoff>(a.offset));
    return a;
}

std::vector<int> envelope(std::ifstream& f, const Audio& a, unsigned step) {
    const std::uint64_t frames = a.size / (2 * a.channels);
    const std::uint64_t unit = std::uint64_t(a.rate) * step;
    const auto count = (frames * 1000 + unit - 1) / unit;
    if (count > 1000000) throw runtime_error("too many peaks, use a larger step in ms");
    std::vector<int> peaks(static_cast<std::size_t>(count));
    std::array<unsigned char, 16384> buffer{};
    std::uint64_t frame = 0;
    for (std::uint32_t left = a.size; left > 0;) {
        const auto n = std::min<std::uint32_t>(left, buffer.size());
        read(f, buffer.data(), n);
        for (unsigned i = 0; i < n; ++frame) {
            // Assign by absolute sample time to avoid drift at rates like 44.1 kHz.
            int& peak = peaks[static_cast<std::size_t>(frame * 1000 / unit)];
            for (unsigned ch = 0; ch < a.channels; ++ch, i += 2) {
                const int raw = static_cast<int>(u16(buffer.data() + i));
                const int value = std::abs(raw < 32768 ? raw : raw - 65536);
                peak = std::max(peak, (value * 255 + 16384) / 32768);
            }
        }
        left -= n;
    }
    return peaks;
}
} // namespace

int main(int argc, char** argv) {
    try {
        if (argc < 2 || argc > 3)
            throw runtime_error("usage: cueloom-peaks AUDIO.wav [step_ms] > audio.peaks.json");
        unsigned step = 50;
        if (argc == 3) {
            const std::string token(argv[2]);
            auto last = token.data() + token.size();
            const auto result = std::from_chars(token.data(), last, step);
            if (result.ec != std::errc{} || result.ptr != last || step < 10 || step > 1000)
                throw runtime_error("step must be an integer from 10 to 1000 ms");
        }
        std::ifstream file(argv[1], std::ios::binary);
        if (!file) throw runtime_error("cannot open WAV file");
        const Audio source = index_wav(file);
        const auto peaks = envelope(file, source, step);
        std::cout << "{\"version\":1,\"stepMs\":" << step << ",\"peaks\":[";
        for (std::size_t i = 0; i < peaks.size(); ++i)
            std::cout << (i ? "," : "") << peaks[i];
        std::cout << "]}\n" << std::flush;
        if (!std::cout) throw runtime_error("cannot write envelope");
        return 0;
    } catch (const std::exception& e) {
        std::cerr << "cueloom-peaks: " << e.what() << '\n';
        return 2;
    }
}
