FROM rust:slim-trixie AS xdsec-sso-server
RUN apt update && apt install pkg-config libssl-dev -y
COPY . /xdsec-sso/
WORKDIR /xdsec-sso
RUN cargo build && cargo test
CMD cargo run -p xdsec-sso-server
EXPOSE 7090
