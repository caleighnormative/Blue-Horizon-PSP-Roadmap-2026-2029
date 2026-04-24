import Chat from '~/components/demo/Chat';
import claude from '~/assets/claude.svg';

const DocumentVectorChat = () => {
  return (
    <Chat
      title="Chat With Your Documents"
      subtitle="RAG Chat (Similarity search using pgvector, streamed response with claude-haiku)"
      apiEndpoint="/api/demo/chat/vector-documents"
      iconSrc={claude}
      iconAlt="Claude"
    />
  );
};

export default DocumentVectorChat;
