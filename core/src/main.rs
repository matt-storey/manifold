// Native entry point. All the real code lives in the library (src/lib.rs) so
// it can be shared with the wasm build, which has no `main`.
fn main() {
    app::run();
}
