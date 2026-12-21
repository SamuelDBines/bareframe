import { useState } from 'react';
import { Button, Toast } from '@bareframe/react';

export default function Example() {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <Button
        variant="secondary"
        onPress={() => {
          setShown(true);
          setTimeout(() => setShown(false), 2500);
        }}
      >
        Copy link
      </Button>
      {shown ? <Toast>Link copied.</Toast> : null}
    </div>
  );
}
